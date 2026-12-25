/** Original GLB models baked in the same 2:1 projection as the game world.
 * Sources + local regeneration: scripts/art/generate-models.mjs.
 * Frames have true alpha, four idle poses and eight walking poses per direction.
 */
import type { BossLook, WorldSnapshot } from "@loose-cannon/shared";
import { Assets, Rectangle, Texture, type Sprite } from "pixi.js";
import { castAsset, type CastSheet } from "./crewPortraits";

export const MODEL_UNIT_SPRITE_H = 94;
export const MODEL_UNIT_ANCHOR_Y = 0.86;
export type ModelPropKind = "taxi" | "sedan" | "dumpster" | "motorcycle" | "phonebooth" | "mailbox" | "hydrant" | "cone";
const props: readonly ModelPropKind[] = ["taxi", "sedan", "dumpster", "motorcycle", "phonebooth", "mailbox", "hydrant", "cone"];
type Style = { width: number; height: number; anchorY: number; displayHeight: number };
const propStyles: Record<ModelPropKind, Style> = {
  taxi: { width: 256, height: 192, anchorY: .75, displayHeight: 110 },
  sedan: { width: 256, height: 192, anchorY: .75, displayHeight: 110 },
  dumpster: { width: 160, height: 160, anchorY: .79, displayHeight: 77 },
  motorcycle: { width: 160, height: 160, anchorY: .78, displayHeight: 82 },
  phonebooth: { width: 128, height: 192, anchorY: .86, displayHeight: 110 },
  mailbox: { width: 96, height: 128, anchorY: .84, displayHeight: 66 },
  hydrant: { width: 96, height: 128, anchorY: .82, displayHeight: 52 },
  cone: { width: 96, height: 96, anchorY: .81, displayHeight: 36 },
};
const frames = new Map<string, Texture[]>();
let loading: Promise<void> | undefined;
let ready = false;

/** One shared promise prevents duplicate loading when scene instances overlap. */
export function loadModelSprites(): Promise<void> {
  if (loading) return loading;
  loading = (async () => {
    try {
      await Promise.all(props.map(async name => {
        const atlas = await Assets.load<Texture>(`/art/sprites/models/${name}.png`);
        atlas.source.scaleMode = "linear";
        const style = propStyles[name];
        frames.set(name, sliceAtlas(atlas, style.width, style.height, 1));
      }));
      ready = true;
    } catch (error) {
      console.warn("[models] atlas loading failed; keeping existing sprite art", error);
      loading = undefined;
    }
  })();
  return loading;
}

export function modelSpritesReady(): boolean { return ready; }

function hash(value: string): number {
  let result = 2166136261;
  for (let i = 0; i < value.length; i++) result = Math.imul(result ^ value.charCodeAt(i), 16777619);
  return result >>> 0;
}

function sliceAtlas(atlas: Texture, w: number, h: number, count: number) {
  return Array.from({length: 8 * count}, (_, i) => new Texture({
    source: atlas.source, frame: new Rectangle(i % count * w, Math.floor(i / count) * h, w, h),
  }));
}

// Only request a character when it first appears on screen. Pixi's fallback art
// stays available if a sheet is missing, and a failed download never loops per frame.
const requested = new Set<CastSheet>();
const lastDraw = new Map<CastSheet, number>();
const keepWarmMs = 20000;
let lastTrim = 0;

function castFrames(atlas: Texture) {
  // The street usually displays a 224px pose at 60–100px. Sampling a single
  // texel pair made fine straps, jewellery and facial details shimmer in motion.
  atlas.source.autoGenerateMipmaps = true;
  atlas.source.scaleMode = "linear";
  return sliceAtlas(atlas, atlas.width/12, atlas.height/8, 12);
}

// Keep recently seen outfits around corners, but don't retain a decoded 14 MB
// sheet and its GPU copy for every pedestrian ever passed on a long trip.
function trimCast(now: number) {
  if (now - lastTrim < 2500) return;
  lastTrim = now;
  for (const [skin, seen] of lastDraw) {
    if (now - seen < keepWarmMs) continue;
    frames.delete(skin);
    lastDraw.delete(skin);
    requested.delete(skin);
    void Assets.unload(castAsset(skin, "sprite"));
  }
}

export function warmActor(skin: CastSheet) {
  if (requested.has(skin)) return;
  requested.add(skin);
  void Assets.load<Texture>(castAsset(skin, "sprite")).then(atlas => {
    frames.set(skin, castFrames(atlas));
    lastDraw.set(skin, performance.now());
  }).catch(error => console.warn("Unable to load character", skin, error));
}

// Only bake looks currently in the realm. One worker renders at a time and
// drops superseded requests. A pre-rendered face remains usable during loading.
const readyLooks = new Map<string, Texture[]>();
const failedLooks = new Set<string>();
const lastVisible = new Map<string, number>();
let maker:Worker | undefined, baking:string | undefined, disabled=false;
let wanted=new Map<string,BossLook>();
let idleTimer=0;
export function syncBossLooks(snap:WorldSnapshot, sprites: ReadonlyMap<string, Sprite>) {
  const now = performance.now();
  trimCast(now);
  const limit = matchMedia("(pointer: coarse)").matches ? 6 : 8;
  const next=new Map<string,BossLook>();
  for(const u of snap.units) if(u.look && u.posseId===snap.you.posseId) next.set(JSON.stringify(u.look),u.look);
  // Reserve the local player first. Don't render 96 poses for a custom boss
  // across town. Other players retain their selected portrait as a fallback.
  for(const u of snap.units) if(u.look && next.size<limit && sprites.get(u.id)?.visible) next.set(JSON.stringify(u.look),u.look);
  for (const key of next.keys()) lastVisible.set(key, now);
  // Spend spare slots on recently visible sheets. A small camera pan or a
  // doorway should not cancel an in-progress bake and immediately restart it.
  for (const [key, look] of wanted) {
    if (next.has(key)) continue;
    if (next.size < limit && (readyLooks.has(key) || baking===key) &&
        now - lastVisible.get(key)! < keepWarmMs) next.set(key, look);
    else lastVisible.delete(key);
  }
  wanted=next;
  for (const key of failedLooks) if(!next.has(key)) failedLooks.delete(key);
  for (const [key,sheet] of readyLooks) if(!next.has(key)) {
    readyLooks.delete(key);
    const bitmap = sheet[0].source.resource as ImageBitmap;
    sheet[0].source.destroy();
    bitmap.close();
  }
  if(baking || disabled) return;
  for(const [key,look] of next) {
    if(readyLooks.has(key) || failedLooks.has(key)) continue;
    clearTimeout(idleTimer);
    try {
      maker ??= new Worker(new URL("./bossAtlas.worker.ts",import.meta.url),{type:"module"});
      baking=key;
      maker.onerror=e=>{
        console.warn("Street model unavailable",e.message);
        maker?.terminate();
        maker=undefined;
        baking=undefined;
        disabled=true;
      };
      maker.onmessage=({data})=>{
        baking=undefined;
        if(data.error){
          console.warn("Could not dress street model",data.error);
          failedLooks.add(key);
        } else if(wanted.has(key)) {
          const atlas=Texture.from(data.bitmap as ImageBitmap,true);
          readyLooks.set(key,castFrames(atlas));
        } else data.bitmap.close();
        idleTimer=window.setTimeout(()=>{maker?.terminate(); maker=undefined;},15000);
      };
      maker.postMessage(look);
    } catch { baking=undefined; disabled=true; }
    break;
  }
}

/** CSS fighters use only the side-facing row of the current street atlas. */
let fightRow:{key:string; url:string}|undefined;
export function bossFightSheet(look:BossLook) {
  const key=JSON.stringify(look);
  if (fightRow?.key===key) return fightRow.url;
  const sheet=readyLooks.get(key);
  if(!sheet) return;
  const canvas=document.createElement("canvas");
  const w=canvas.width=sheet[0].width*12;
  const h=canvas.height=sheet[0].height;
  canvas.getContext("2d")!.drawImage(sheet[0].source.resource,0,h*3,w,h,0,0,w,h);
  fightRow={key,url:canvas.toDataURL()};
  return fightRow.url;
}

/** `phase` uses existing walkCycle radians; direction is the server 0–7 octant. */
export function modelUnitTexture(skin: CastSheet, direction: number, phase = 0, walking = false, look?:BossLook): Texture | null {
  const sheet=look && readyLooks.get(JSON.stringify(look));
  if (!sheet) {
    if (!frames.has(skin)) { warmActor(skin); return null; }
    lastDraw.set(skin, performance.now());
  }
  const octant = ((Math.round(direction) % 8) + 8) % 8;
  const cycle = ((phase / (Math.PI * 2)) % 1 + 1) % 1;
  const frame = walking ? 4 + Math.floor(cycle * 8) : Math.floor(cycle * 4);
  return (sheet ?? frames.get(skin))?.[octant * 12 + frame] ?? null;
}

export function modelPropKind(kind: string, id = ""): ModelPropKind | null {
  if (id.startsWith("traffic_sedan_")) return "sedan";
  if (kind === "car") return /taxi|cab/i.test(id) || hash(id) % 3 === 0 ? "taxi" : "sedan";
  return props.includes(kind as ModelPropKind) ? kind as ModelPropKind : null;
}

export function modelPropStyle(kind: string, id = ""): Style | null {
  const key = modelPropKind(kind, id);
  return key ? propStyles[key] : null;
}

export function modelPropTexture(kind: string, direction = 4, id = ""): Texture | null {
  if (!ready) return null;
  const key = modelPropKind(kind, id);
  return key ? frames.get(key)?.[((Math.round(direction) % 8) + 8) % 8] ?? null : null;
}
