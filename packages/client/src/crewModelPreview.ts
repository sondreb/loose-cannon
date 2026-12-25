import { easeZoom, wheelZoom } from "./zoom";
import type { UnitPublic } from "@loose-cannon/shared";
import type * as Three from "three";
import { castAsset, modelCrewSkin, type ModelCrewSkin } from "./crewPortraits.js";
import "./crew-model-preview.css";

type Preview = { fit:(skin:ModelCrewSkin,look:UnitPublic["look"])=>void; equip: (id: UnitPublic["weapon"]) => void; panel: HTMLElement; name: HTMLElement; dispose: () => void };
const previews = new WeakMap<HTMLElement, Preview>();

/** Dedicated nested panel; existing profile content is never replaced.
 * Call with open=false when the editor closes to release its WebGL context.
 */
export function syncCrewModelPreview(host: HTMLElement, unit: UnitPublic | null, open: boolean): void {
  const current = previews.get(host);
  if (!open || !unit) {
    current?.dispose();
    previews.delete(host);
    return;
  }
  let skin = modelCrewSkin(unit);
  if (current) {
    current.fit(skin,unit.look);
    current.name.textContent = unit.name;
    current.equip(unit.weapon);
    if (!host.contains(current.panel)) host.append(current.panel);
    return;
  }
  const panel = document.createElement("section");
  panel.className = "crew-model-preview";
  panel.setAttribute("aria-label", "Interactive crew model");
  const top = document.createElement("div");
  top.className = "crew-model-preview__header";
  const title = document.createElement("strong");
  title.textContent = unit.name;
  const badge = document.createElement("span");
  badge.textContent = "CREW INSPECTION";
  top.append(title, badge);
  const viewport = document.createElement("div");
  viewport.className = "crew-model-preview__viewport";
  viewport.tabIndex = 0;
  viewport.setAttribute("role", "img");
  viewport.setAttribute("aria-label", "3D crew model. Drag or use left and right arrows to rotate. Use plus and minus to zoom.");
  const status = document.createElement("span");
  status.className = "crew-model-preview__status";
  const loading = "Getting the crew ready…";
  status.textContent = loading;
  status.setAttribute("role", "status");
  viewport.append(status);
  const controls = document.createElement("div");
  controls.className = "crew-model-preview__controls";
  const makeButton = (text: string, label: string): HTMLButtonElement => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = text;
    button.setAttribute("aria-label", label);
    controls.append(button);
    return button;
  };
  const idle = makeButton("Idle", "Play idle animation");
  const walk = makeButton("Walk", "Play walking animation");
  const framing = makeButton("Full", "Show full outfit");
  idle.setAttribute("aria-pressed", "true");
  walk.setAttribute("aria-pressed", "false");
  viewport.title = "Drag to turn · Scroll to zoom";
  const zoomOut = makeButton("−", "Zoom out");
  const zoomIn = makeButton("+", "Zoom in");
  const reset = makeButton("↺", "Reset model view");
  const setControls = (enabled: boolean) => {
    for (const button of [idle, walk, framing, zoomOut, zoomIn, reset]) button.disabled = !enabled;
  };
  setControls(false);
  panel.append(top, viewport, controls);
  host.append(panel);
  // Keep the original camera, animation mixer and WebGL context on expansion.
  const theater=document.createElement("dialog");
  theater.className="inspection-dialog";
  theater.setAttribute("aria-label","Inspect crew model");
  const expand=document.createElement("button");
  expand.type="button";
  expand.className="inspection-expand";
  expand.setAttribute("aria-expanded","false");
  expand.title="Expand model";
  expand.setAttribute("aria-label",expand.title);
  expand.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6"/></svg>';
  panel.append(expand);
  const collapse=()=>{
    if(!theater.open)return;
    theater.close();
    host.append(panel);
    theater.remove();
    expand.setAttribute("aria-expanded","false");
    expand.setAttribute("aria-label",expand.title="Expand model");
    expand.focus({preventScroll:true});
  };
  expand.addEventListener("click",()=>{
    if(theater.open)return collapse();
    host.append(theater);
    theater.append(panel);
    expand.setAttribute("aria-expanded","true");
    expand.setAttribute("aria-label",expand.title="Shrink model");
    theater.showModal();
    viewport.focus({preventScroll:true});
  });
  theater.addEventListener("cancel",e=>{e.preventDefault();collapse();});
  theater.addEventListener("click",e=>{if(e.target===theater)collapse();});
  theater.addEventListener("keydown",e=>e.stopPropagation());

  let disposed = false;
  let cleanup = (): void => {};
  const controller = new AbortController();
  let look=unit.look;
  let refit:(()=>void)|undefined;
  let reload:(()=>void)|undefined;
  let version=0;
  let weapon = unit.weapon;
  let equip: (() => void) | undefined;
  const showFallback = () => {
    const fallback = document.createElement("div");
    fallback.className = "crew-model-preview__fallback";
    fallback.style.backgroundImage = `url(${castAsset(skin, "sprite")})`;
    viewport.prepend(fallback);
    status.textContent = "Crew portrait · 3D preview unavailable";
    status.classList.add("is-fallback");
  };
  const state: Preview = {
    panel, name: title,
    fit(nextSkin,next) {
      if(nextSkin===skin && JSON.stringify(next)===JSON.stringify(look)) return;
      const changeModel=nextSkin!==skin || next?.outfit!==look?.outfit;
      skin=nextSkin;
      look=next;
      if(changeModel) {
        version++;
        viewport.querySelector(".crew-model-preview__fallback")?.remove();
        reload?.();
      } else refit?.();
    },
    equip(id) {
      if (id === weapon) return;
      weapon = id;
      equip?.();
    },
    dispose: () => {
      disposed = true;
      controller.abort();
      cleanup();
      cleanup = () => {};
      theater.close();
      theater.remove();
      panel.remove();
    },
  };
  previews.set(host, state);

  // These imports execute only when an editor actually opens.
  void Promise.all([import("three"), import("./tailor"), import("./weaponModels")]).then(([THREE, { loadActor, fitActor, disposeObject }, { weaponModel }]) => {
    if (disposed) return;
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
    renderer.setPixelRatio(Math.min(2.5, Math.max(2, window.devicePixelRatio || 1)));
    renderer.setClearColor(0, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.17;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.domElement.setAttribute("aria-hidden", "true");
    viewport.append(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, .1, 30);
    const hemi = new THREE.HemisphereLight(0xdce6ff, 0x976b56, 1.5);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xffe1bf, 3.35);
    key.position.set(-4.8, 4.3, 5.6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -1.2, right: 1.2, top: 2.25, bottom: -.6, near: 5, far: 11 });
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.normalBias = .003;
    key.shadow.radius = 2.4;
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xffb148, 4.15);
    rim.position.set(3, 2.3, -4.7);
    scene.add(rim);
    const bounce = new THREE.DirectionalLight(0xffc7b4, .84);
    bounce.position.set(3, .2, 4);
    scene.add(bounce);
    const kick = new THREE.DirectionalLight(0xff5742, 2.55);
    kick.position.set(-3, 1, -4);
    scene.add(kick);
    // Scuffed gunmetal turntable with baked, diffuse occlusion under the boots.
    const disk = document.createElement("canvas");
    disk.width = disk.height = 256;
    const brush = disk.getContext("2d")!;
    const pool = brush.createRadialGradient(128,128,12,128,128,128);
    pool.addColorStop(0,"#0b1017");
    pool.addColorStop(.66,"#504442");
    pool.addColorStop(.95,"#33292c");
    pool.addColorStop(1,"#191922");
    brush.fillStyle = pool;
    brush.fillRect(0,0,256,256);
    for (let i = 0; i < 96; i++) {
      brush.strokeStyle = i % 4 ? "#05131e35" : "#ffdfac25";
      brush.beginPath();
      brush.arc(128,128,29 + i,i * 3.7,i * 3.7 + .35 + (i % 5) * .27);
      brush.stroke();
    }
    const metal = new THREE.CanvasTexture(disk);
    metal.colorSpace = THREE.SRGBColorSpace;
    const platform = new THREE.Mesh(new THREE.CylinderGeometry(.60, .64, .07, 48),
      new THREE.MeshStandardMaterial({ map: metal, roughness: .54, metalness: .32 }));
    platform.position.y = -.055;
    platform.receiveShadow = true;
    scene.add(platform);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.595, .006, 5, 64), new THREE.MeshStandardMaterial({ color: 0xb0945d, roughness: .4, metalness: .65 }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -.015;
    scene.add(ring);

    let frame = 0;
    let lastTime = 0;
    let visible = false;
    const startYaw = .32, startPitch = .075;
    let yaw = startYaw, pitch = startPitch;
    let turnTo: { yaw: number; pitch: number } | undefined;
    const close = 1.06, full = 3.53;
    const inspection = full;
    let distance = inspection, targetDistance = distance;
    let mixer: Three.AnimationMixer | undefined;
    let model: Three.Group | undefined;
    let activeAction: Three.AnimationAction | undefined;
    let eyelids: number[] | undefined;
    let blinkTime = 0;
    let walking = false;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const canDraw = (): boolean => !disposed && !!model && visible && !document.hidden && panel.isConnected && viewport.clientWidth > 0;
    const draw = (): void => {
      // Ease from a face study to a full-body view without cropping the head.
      const focus = 1 + .744 * THREE.MathUtils.clamp((full - distance) / (full - close), 0, 1);
      camera.position.set(Math.sin(yaw) * Math.cos(pitch) * distance, focus + Math.sin(pitch) * distance, Math.cos(yaw) * Math.cos(pitch) * distance);
      camera.lookAt(0, focus, 0);
      renderer.render(scene, camera);
      // The canvas can retain the last frame even after the old scene is gone.
      if (!panel.dataset.look) {
        panel.dataset.look = skin;
        status.remove();
        setControls(true);
      }
    };
    const animate = (time: number): void => {
      frame = 0;
      if (!canDraw()) return;
      const delta = Math.min(.05, lastTime ? (time - lastTime) / 1000 : 0);
      lastTime = time;
      distance = reduceMotion ? targetDistance : easeZoom(distance, targetDistance, delta);
      if (turnTo) {
        const amount = reduceMotion ? 1 : 1 - Math.exp(-14 * delta);
        yaw += (turnTo.yaw - yaw) * amount;
        pitch += (turnTo.pitch - pitch) * amount;
        if (Math.abs(turnTo.yaw - yaw) + Math.abs(turnTo.pitch - pitch) < .001) turnTo = undefined;
      }
      if (!reduceMotion || walking) mixer?.update(delta);
      if (eyelids && !reduceMotion) {
        // Quick closure, slower release. Keep this separate from the walk
        // clip so blinking never locks to the rhythm of the feet.
        blinkTime += delta;
        if (blinkTime > .196) blinkTime = -2.6 - Math.random() * 3.2;
        const t = blinkTime < .068 ? blinkTime / .068 : (.196 - blinkTime) / .128;
        eyelids[0] = THREE.MathUtils.smoothstep(t, 0, 1);
      }
      draw();
      if (!reduceMotion || walking) frame = requestAnimationFrame(animate);
    };
    const wake = (): void => {
      if (canDraw() && !frame) {
        lastTime = 0;
        frame = requestAnimationFrame(animate);
      }
    };
    const pause = (): void => { if (frame) cancelAnimationFrame(frame); frame = 0; lastTime = 0; };
    const resize = (): void => {
      const width = viewport.clientWidth;
      if (!width) return;
      const height = viewport.clientHeight || 180;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      wake();
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(viewport);
    const visibilityObserver = new IntersectionObserver(entries => {
      visible = entries[0]?.isIntersecting ?? false;
      if (visible) wake(); else pause();
    });
    visibilityObserver.observe(viewport);
    const visibilityChanged = (): void => { if (document.hidden) pause(); else wake(); };
    document.addEventListener("visibilitychange", visibilityChanged, { signal: controller.signal });
    cleanup = () => {
      pause();
      resizeObserver.disconnect();
      visibilityObserver.disconnect();
      mixer?.stopAllAction();
      if (model) mixer?.uncacheRoot(model);
      disposeObject(scene);
      key.shadow.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    };

    const zoom = (delta: number): void => {
      targetDistance = Math.max(1.02, Math.min(6, targetDistance + delta));
      framing.textContent = targetDistance < 2.75 ? "Full" : "Face";
      framing.setAttribute("aria-label", targetDistance < 2.75 ? "Show full outfit" : "Show face");
      wake();
    };
    zoom(0);
    const frameModel = (face: boolean): void => {
      const angle = (face ? .055 : startYaw) - yaw;
      turnTo = { yaw: yaw + Math.atan2(Math.sin(angle), Math.cos(angle)), pitch: face ? .015 : startPitch };
      zoom((face ? close : full) - targetDistance);
    };
    framing.addEventListener("click", () => frameModel(targetDistance >= 2.75), { signal: controller.signal });
    zoomIn.addEventListener("click", () => zoom(-.35), { signal: controller.signal });
    zoomOut.addEventListener("click", () => zoom(.35), { signal: controller.signal });
    reset.addEventListener("click", () => frameModel(false), { signal: controller.signal });
    let pointer: { id: number; x: number; y: number } | undefined;
    viewport.addEventListener("pointerdown", event => {
      if (event.button !== 0) return;
      turnTo = undefined;
      pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
      viewport.setPointerCapture(event.pointerId);
      viewport.classList.add("is-dragging");
    }, { signal: controller.signal });
    viewport.addEventListener("pointermove", event => {
      if (!pointer || pointer.id !== event.pointerId) return;
      yaw -= (event.clientX - pointer.x) * .012;
      pitch = Math.max(-.12, Math.min(.68, pitch + (event.clientY - pointer.y) * .007));
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      wake();
    }, { signal: controller.signal });
    const release = (): void => { pointer = undefined; viewport.classList.remove("is-dragging"); };
    viewport.addEventListener("pointerup", release, { signal: controller.signal });
    viewport.addEventListener("pointercancel", release, { signal: controller.signal });
    viewport.addEventListener("lostpointercapture", release, { signal: controller.signal });
    viewport.addEventListener("wheel", event => {
      event.preventDefault();
      zoom(targetDistance * Math.expm1(-wheelZoom(event)));
    }, { passive: false, signal: controller.signal });
    viewport.addEventListener("keydown", event => {
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") turnTo = undefined;
      if (event.key === "ArrowLeft") yaw -= .18;
      else if (event.key === "ArrowRight") yaw += .18;
      else if (event.key === "+" || event.key === "=") zoom(-.25);
      else if (event.key === "-") zoom(.25);
      else return;
      event.preventDefault();
      event.stopPropagation();
      wake();
    }, { signal: controller.signal });
    let clips:Three.AnimationClip[]=[];
    const clearModel=()=>{
      pause();
      delete panel.dataset.look;
      delete panel.dataset.style;
      delete panel.dataset.weapon;
      setControls(false);
      equip=refit=undefined;
      if(model){
        mixer?.stopAllAction();
        mixer?.uncacheRoot(model);
        scene.remove(model);
        disposeObject(model);
      }
      model=undefined;
      mixer=undefined;
      eyelids=undefined;
      clips=[];
      activeAction=undefined;
    };
    const swap=async (request:number)=>{
      const gltf=await loadActor(skin,look);
      if(disposed || version!==request) { disposeObject(gltf.scene); return; }
      clips=gltf.animations;
      model=gltf.scene;
      eyelids=(model.getObjectByName("portrait") as Three.Mesh | undefined)?.morphTargetInfluences;
      blinkTime=-1.5-Math.random()*1.6;
      refit=()=>{
        if(request!==version || !model || !look) return;
        fitActor(model,look);
        panel.dataset.style=JSON.stringify(look);
        wake();
      };
      refit();
      model.traverse(object=>{
        if (!(object as Three.Mesh).isMesh) return;
        object.castShadow=true;
        object.receiveShadow=true;
      });
      const grip=model.getObjectByName("sidearm");
      equip=()=>{
        if(!grip) return;
        disposeObject(grip);
        grip.clear().add(weaponModel(weapon));
        panel.dataset.weapon=weapon;
        wake();
      };
      equip();
      scene.add(model);
      mixer=new THREE.AnimationMixer(model);
      play(walking);
      resize();
    };
    const play = (walkCycle: boolean): void => {
      walking = walkCycle;
      const clip = clips.find(animation => animation.name === (walkCycle ? "Street walk" : "Armed idle"));
      if (clip && mixer) {
        const next = mixer.clipAction(clip);
        if (next !== activeAction) {
          if (reduceMotion) activeAction?.stop();
          else activeAction?.fadeOut(.25);
          next.reset().play();
          if (activeAction && !reduceMotion) next.fadeIn(.25);
          if (reduceMotion) mixer.update(0);
          activeAction = next;
        }
      }
      idle.setAttribute("aria-pressed", String(!walkCycle));
      walk.setAttribute("aria-pressed", String(walkCycle));
      wake();
    };
    idle.addEventListener("click", () => play(false), { signal: controller.signal });
    walk.addEventListener("click", () => { zoom(full - targetDistance); play(true); }, { signal: controller.signal });
    // Initial load and later swaps share the same stale success/error checks.
    reload=()=>{
      const request=version;
      clearModel();
      status.classList.remove("is-fallback");
      status.textContent=loading;
      viewport.append(status);
      void swap(request).catch(error=>{
        if (disposed || version!==request) return;
        clearModel();
        console.warn("[crew preview] Outfit unavailable",error);
        showFallback();
      });
    };
    reload();
  }).catch(error => {
    if (disposed) return;
    cleanup();
    cleanup = () => {};
    viewport.querySelector("canvas")?.remove();
    console.warn("[crew preview] 3D unavailable; showing crew sprite", error);
    reload = showFallback;
    showFallback();
  });
}
