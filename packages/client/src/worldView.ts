import {
  aiRoleLabel,
  DAYDREAM, CLUB_STATIONS, TWISTER, VENUE_ROOM, VENUE_SEARCH,
  activeTicks,
  TICK_HZ,
  dayPhaseFromTick,
  INTERACT_RANGE,
  isSafeWorldPos,
  lightingLook,
  moveSpeedTilesPerSec,
  crewTravelSpeed,
  QUAY_X,
  wireStops,
  SAFE_Y_MAX,
  TILE_H,
  TILE_W,
  weatherFromTick,
  WEAPONS,
  type BuildingPublic,
  type CombatFxEvent,
  type DayPhase,
  type LightingLook,
  type WeatherKind,
  propHustleAction,
  type PropPublic,
  type UnitPublic,
  type WeaponId,
  type WorldSnapshot,
} from "@loose-cannon/shared";
import { Application, Container, Graphics, Sprite, Text } from "pixi.js";
import { yacht, DeckLights } from "./daydream";
import { venueInterior } from "./venueInterior";
import { easeZoom } from "./zoom";
import { CombatEffects } from "./combatEffects";
import { RaidRoom } from "./raidRoom";
import { RaidEffects } from "./raidEffects";
import { VaultView } from "./vaultView";
import { drawRex, loadRex } from "./rexRoom";
import { FloorShow } from "./floorShow";
import { Twister } from "./twister";
import { StreetRides } from "./rides";
import { Storefronts } from "./storefronts";
import { Crossfire, CROSSING_WIDTH, WetFooting, warmCrossfire } from "./crossfire";
import { Junctions } from "./junctions";
import { StreetMotion, drawPier } from "./streetMotion";
import { syncBossLooks, loadModelSprites, warmActor, modelUnitTexture, modelPropTexture, modelPropStyle, MODEL_UNIT_ANCHOR_Y, MODEL_UNIT_SPRITE_H } from "./modelSprites";
import { modelCrewSkin } from "./crewPortraits";
import { StreetLighting, drawStreetLamp, isStreetLamp } from "./streetLighting";
import { CityBackdrop } from "./skyline";
import { StreetLabels } from "./streetLabels";
import { crewOutline } from "./streetCrew";
import { parapet, isoDetailBox, buildingHeight, drawArchitecture, loadArchitecture } from "./architecture";
import { asphaltColor, asphaltGrit, asphaltNoise, sidewalkColor } from "./asphalt.js";
import { screenToWorld as isoScreenToWorld, worldToScreen } from "./iso.js";
import {
  DANCER_SPRITE_H,
  loadGameSprites,
  propTexture,
  PROP_SPRITE_H,
  unitTexture,
  UNIT_SPRITE_H,
} from "./sprites.js";
import {
  floorTextureMatrix,
  groundTexForType,
  isoTileMatrix,
  loadWorldTextures,
  texturesReady,
  wallFaceMatrix,
  worldTexture,
} from "./textures.js";
import {
  facingFlip,
  facingFromDelta,
  facingLean,
  facingToDir,
  walkCycle,
  strideAdvance,
} from "./unitAnim.js";


function armorBulk(armor: string): number {
  if (armor === "plate") return 3;
  if (armor === "kevlar") return 2;
  if (armor === "leather") return 1;
  return 0;
}

function weaponTier(weapon: string): number {
  const order = [
    "pipe",
    "switchblade",
    "pistol",
    "uzi",
    "shotgun",
    "tommy",
    "minigun",
    "flamethrower",
  ];
  return Math.max(0, order.indexOf(weapon));
}

function threatPips(u: UnitPublic): number {
  const bulk = armorBulk(u.armor);
  const wt = weaponTier(u.weapon);
  const stats =
    Math.max(0, u.stats.aim - 5) +
    Math.max(0, u.stats.guts - 5) +
    Math.max(0, u.stats.muscle - 5);
  return Math.min(5, Math.floor(bulk + wt * 0.5 + stats * 0.25));
}

function shade(color: number, factor: number): number {
  const r = Math.min(255, Math.max(0, ((color >> 16) & 0xff) * factor));
  const g = Math.min(255, Math.max(0, ((color >> 8) & 0xff) * factor));
  const b = Math.min(255, Math.max(0, (color & 0xff) * factor));
  return (r << 16) | (g << 8) | b;
}

function lerpColor(a: number, b: number, t: number): number {
  const ar = (a >> 16) & 0xff,
    ag = (a >> 8) & 0xff,
    ab = a & 0xff;
  const br = (b >> 16) & 0xff,
    bg = (b >> 8) & 0xff,
    bb = b & 0xff;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return (r << 16) | (g << 8) | bl;
}

/** Multiply two RGB colors (0xffffff = identity). */
function mulTint(a: number, b: number): number {
  if (b === 0xffffff) return a;
  if (a === 0xffffff) return b;
  const ar = (a >> 16) & 0xff,
    ag = (a >> 8) & 0xff,
    ab = a & 0xff;
  const br = (b >> 16) & 0xff,
    bg = (b >> 8) & 0xff,
    bb = b & 0xff;
  const r = Math.round((ar * br) / 255);
  const g = Math.round((ag * bg) / 255);
  const bl = Math.round((ab * bb) / 255);
  return (r << 16) | (g << 8) | bl;
}

/** War-zone darkness increases south of the safe line */
function warFactor(y: number): number {
  if (y < SAFE_Y_MAX) return 0;
  return Math.min(1, (y - SAFE_Y_MAX) / 28);
}

interface UnitVisual {
  x: number;
  y: number;
  tx: number;
  ty: number;
  facing: number;
  phase: number;
  moving: boolean;
  /** Local prediction active (WASD / click) */
  predicted: boolean;
  /** "dir" = WASD, "click" = path to point */
  predMode: "none" | "dir" | "click";
  predDirX: number;
  predDirY: number;
  lastServerX: number;
  lastServerY: number;
}

export type HoverTarget =
  | { kind: "unit"; id: string; label: string; action: string }
  | { kind: "building"; id: string; label: string; action: string }
  | { kind: "prop"; id: string; label: string; action: string }
  | null;

const MIN_ZOOM = 0.65;
const MAX_ZOOM = 2;
/** Interiors can zoom in tighter so the whole room fills the view */
const MAX_INTERIOR_ZOOM = 2.15;
const BLOCK = 8; // tiles per cached outdoor block

export class WorldView {
  app: Application;
  root = new Container();
  mapLayer = new Container();
  buildingLayer = new Container();
  propGfx = new Graphics();
  entityLayer = new Container();
  private tileGfx = new Graphics();
  private street = new StreetMotion();
  private storefronts!: Storefronts;
  private venue?: Sprite;
  private moored?: Sprite;
  private deck=new DeckLights();
  private buildingGfx = new Graphics();
  private entityGfx = new Graphics();
  private hoverGfx = new Graphics();
  private combat = new CombatEffects();
  private vault = new VaultView();
  private raidRoom = new RaidRoom();
  private raidEffects = new RaidEffects();
  private rainGfx = new Graphics();
  private labels = new Container();
  private streetLabels = new StreetLabels();
  private overlayLayer = new Container();
  private exitSign = new Container();
  private exitPlate = new Graphics();
  private exitWord = new Text({text:"EXIT",resolution:3,style:{
    fontSize:13, fontFamily:"system-ui,sans-serif",fontWeight:"900",letterSpacing:1,
  }});
  private exitFocused?: boolean;
  /** Screen-space day/night + district wash (not under camera zoom) */
  private backdrop = new CityBackdrop();
  private atmosphereGfx = new Graphics();
  private streetLights = new StreetLighting();
  private buildingVisuals = new Map<string, Container>();
  private fadedBuildings = new Set<string>();
  /** Pixel-art unit chips (combat-scene style) */
  private unitSpriteLayer = new Container();
  private unitSprites = new Map<string, Sprite>();
  private weaponSprites = new Map<string, Sprite>();
  /** Pixel-art props (taxi, dumpster, …) */
  private propSpriteLayer = new Container();
  private propSprites = new Map<string, Sprite>();
  /** Quick tile type lookup for roads/crosswalks */
  private tileTypeAt = new Map<string, string>();
  private focusX = 0;
  private focusY = 0;
  private snapCamera = true;
  private pinchZoom = false;
  private followX = 0;
  private followY = 0;
  private zoom = 1;
  private zoomTarget = 1;
  private mapBuiltFor = "";
  private propState = "";
  private rides = new StreetRides();
  private twister = new Twister();
  private show = new FloorShow();
  private riding = new Set<string>();
  private cachedFloors: WorldSnapshot["floors"] = [];
  private cachedBlocked: WorldSnapshot["blocked"] = [];
  private lastSnap: WorldSnapshot | null = null;
  private visuals = new Map<string, UnitVisual>();
  private labelPool = new Map<string, Text>();
  private moveMarker: { x: number; y: number; life: number } | null = null;
  private hover: HoverTarget = null;
  private time = 0;
  private localPosseId: string | null = null;
  private frame = 0;
  private terrain = new Container();
  private terrainKey = "";
  private junctions = new Junctions();
  private crossing = new Crossfire();
  private wetFooting = new WetFooting();
  private contact = new Graphics();
  private blocks = new Map<string, { gfx: Graphics; sx: number; sy: number }>();
  private viewportX = NaN;
  private viewportY = NaN;
  private viewportW = 0;
  private viewportH = 0;
  private mapRedrawPending = false;
  private buildingLabelPool: Text[] = [];
  /** Remember outdoor zoom when entering a building */
  private outdoorZoomTarget = 1;
  private wasInside = false;
  private interiorZoomLocked = false;
  /** Cached lighting for this frame / map redraw */
  private look: LightingLook = lightingLook("night", "downtown", false, "clear");
  private lastDayPhase: DayPhase | null = null;
  private lastWeather: WeatherKind | null = null;
  private lastLightKey = "";

  constructor(private canvas: HTMLCanvasElement) {
    this.app = new Application();
  }

  async init(): Promise<void> {
    await this.app.init({
      canvas: this.canvas,
      resizeTo: window,
      // Combat-scene night purple (modulated by day/night each frame)
      background: 0x0e0c18,
      antialias: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      autoDensity: true,
      powerPreference: "high-performance",
      // roundPixels causes shimmer/glitches on textured walls under continuous zoom
      roundPixels: false,
    });
    // Load painted goons / props / world textures (non-blocking if fail → procedural fallback)
    await Promise.all([
      loadModelSprites().catch(() => undefined),
      loadRex().catch(() => undefined),
      loadArchitecture().catch(() => undefined),
      loadGameSprites().catch(() => undefined),
      loadWorldTextures().catch(() => undefined),
    ]);
    this.storefronts = new Storefronts();
    // Decode in the background before the board opens on a cold cache.
    void warmCrossfire();
    // Rain + atmosphere are screen-space siblings of root (never under camera zoom)
    this.rainGfx.eventMode = "none";
    this.atmosphereGfx.eventMode = "none";
    this.app.stage.addChild(this.backdrop.horizon, this.root, this.rainGfx, this.atmosphereGfx, this.backdrop.shade);
    this.root.addChild(
      this.mapLayer,
      this.streetLights.ground,
      this.street.traffic,
      this.junctions.lights,
      this.propGfx,
      this.buildingLayer,
      this.storefronts.layer,
      this.propSpriteLayer,
      this.entityLayer,
      this.streetLights.air,
      this.street.markers,
      this.overlayLayer,
    );
    this.mapLayer.addChild(this.tileGfx, this.terrain, this.junctions.floor, this.street.wake);
    this.buildingLayer.addChild(this.buildingGfx, this.raidRoom.layer, this.crossing.layer, this.twister.layer);
    this.exitWord.anchor.set(.5);
    this.exitWord.position.set(9,-.5);
    this.exitSign.addChild(this.exitPlate,this.exitWord);
    this.unitSpriteLayer.sortableChildren = true;
    this.entityLayer.addChild(
      this.vault.layer,
      this.wetFooting.layer,
      this.contact,
      this.raidEffects.floor,
      this.combat.ground,
      this.combat.burns.layer,
      this.rides.layer,
      this.unitSpriteLayer,
      this.entityGfx,
      this.hoverGfx,
      this.labels,
      this.raidEffects.air,
      this.combat.layer,
    );
    this.app.ticker.maxFPS = 60;
    this.app.ticker.minFPS = 30;
    this.app.ticker.add((ticker) => {
      // deltaMS is capped by Pixi's minimum FPS. Use real elapsed time for
      // following network positions so slow frames don't build up travel debt.
      const followDt = Math.min(.25, ticker.elapsedMS / 1000);
      const dt = Math.min(0.05, followDt);
      this.time += dt;
      this.frame++;
      this.stepPrediction(dt);
      this.interpolateLocals(followDt);
      this.interpolateRemotes(followDt);
      this.updateCamera(followDt);
      if (this.lastSnap) this.refreshLighting(this.lastSnap);
      if (this.mapRedrawPending && this.lastSnap) {
        this.drawMapViewport(this.lastSnap);
        this.mapRedrawPending = false;
      } else if (this.blocks.size) {
        // The first frame uploads new geometry. Afterwards skip drawing blocks
        // beyond the viewport, allowing for lamp posts above the ground.
        const halfW = this.app.screen.width / (2 * this.zoom) + BLOCK * TILE_W / 2 + 40;
        const halfH = this.app.screen.height / (2 * this.zoom) + BLOCK * TILE_H / 2 + 100;
        for (const block of this.blocks.values()) {
          block.gfx.renderable = Math.abs(block.sx - this.focusX) <= halfW &&
            Math.abs(block.sy - this.focusY) <= halfH;
        }
      }
      if (this.lastSnap) {
        this.storefronts.layer.visible = !this.lastSnap.you.insideBuildingId;
        if (this.storefronts.layer.visible) this.storefronts.update(this.followX, this.followY, this.look, dt);
        this.junctions.update(!!this.lastSnap.you.insideBuildingId, this.look, this.time);
        this.street.update(this.lastSnap, this.followX, this.followY, this.time, this.look);
        this.updateBuildingCutaway(this.lastSnap, dt);
        this.streetLights.update(this.lastSnap, this.look, this.time, { x: this.followX, y: this.followY }, this.cachedFloors);
        this.vault.update(this.lastSnap.mission?.vault, this.time, this.zoom, this.combat.reduced);
        this.crossing.update(this.time, this.combat.reduced);
        if(this.deck.visible && this.lastSnap.you.insideBuildingId===DAYDREAM.id)this.deck.update(this.time,this.combat.reduced);
        this.twister.update(this.lastSnap.you.clubTrack, this.time, this.combat.reduced);
        this.raidRoom.update(this.time, this.combat.reduced);
        this.raidEffects.draw(this.lastSnap, followDt, this.combat.reduced);
        if(!this.entityGfx.visible && !this.lastSnap.mission?.flash) this.raidEffects.floor.visible=false;
        this.drawEntities(this.lastSnap);
        this.combat.draw(followDt,this.zoom,this.app.screen.width <= 700,this.labelPool,this.weaponSprites);
        this.drawHoverOverlay(this.lastSnap);
        this.drawWeather(this.lastSnap);
        this.drawAtmosphere();
      }
    });
  }

  /** Current day/night + district look (for HUD). */
  getLighting(): LightingLook {
    return this.look;
  }

  private refreshLighting(snap: WorldSnapshot): void {
    const phase = snap.dayPhase ?? dayPhaseFromTick(snap.tick);
    const weather: WeatherKind = snap.weather ?? weatherFromTick(snap.tick);
    const indoor = !!snap.you.insideBuildingId;
    let place = indoor
      ? (snap.you.insideBuildingId ?? snap.you.districtId)
      : snap.you.districtId;
    // Mission layers are mi_*; use cloned template kind for palette (e.g. coldstore frost tint)
    if (indoor && place?.startsWith("mi_")) {
      const tmpl = snap.buildings.find((b) => b.id === place);
      if (tmpl?.kind) place = tmpl.kind;
    }
    const key = `${phase}|${weather}|${place}|${indoor ? 1 : 0}`;
    if (key !== this.lastLightKey) {
      this.lastLightKey = key;
      this.look = lightingLook(phase, place, indoor, weather);
      if (this.mapBuiltFor) this.drawBuildings(snap);
      if (this.lastDayPhase !== phase || this.lastWeather !== weather) {
        this.lastDayPhase = phase;
        this.lastWeather = weather;
        // Phase / weather change ground wetness — rebuild outdoor tiles
        if (!indoor) this.mapRedrawPending = true;
      }
      // District / indoor changes also need horizon/neon refresh
      this.mapRedrawPending = true;
    }
    // Sky follows phase even between full rebuilds
    try {
      this.app.renderer.background.color = this.look.sky;
    } catch {
      /* older pixi path */
    }
  }

  /** Full-screen color wash (screen space, above world). */
  /** Hold for a clean action shot. Input, combat and world time keep running. */
  setCleanView(active:boolean) {
    for(const layer of [this.labels,this.entityGfx,this.hoverGfx,this.overlayLayer]) layer.visible=!active;
    this.street.markers.renderable=!active;
    this.combat.hideCaptions=active;
  }

  private drawAtmosphere(): void {
    const g = this.atmosphereGfx;
    g.clear();
    const w = this.app.screen.width;
    const h = this.app.screen.height;
    this.backdrop.update(w, h, this.focusX, !!this.lastSnap?.you.insideBuildingId, this.look);
    const { overlay, overlayAlpha } = this.look;
    if (overlayAlpha <= 0.01) return;
    g.rect(0, 0, w, h).fill({ color: overlay, alpha: overlayAlpha * .43 });
  }

  getSnapshot(): WorldSnapshot | null {
    return this.lastSnap;
  }

  getZoom(): number {
    return this.zoom;
  }

  private minZoomNow(): number {
    return this.lastSnap?.you.clubTrack ? Math.min(MIN_ZOOM,this.app.screen.width/686) : MIN_ZOOM;
  }

  private maxZoomNow(): number {
    const indoors = !!this.lastSnap?.you.insideBuildingId;
    return indoors ? MAX_INTERIOR_ZOOM : MAX_ZOOM;
  }

  /** Wheel and key steps are proportional at every magnification. */
  adjustZoom(delta: number): void {
    this.interiorZoomLocked = this.pinchZoom = false;
    this.zoomTarget = Math.min(this.maxZoomNow(), Math.max(this.minZoomNow(), this.zoomTarget * Math.exp(delta)));
  }

  /** Apply pinch input on the next render, atomically with the projection. */
  setZoom(z: number): number {
    this.interiorZoomLocked = false;
    this.pinchZoom = true;
    return this.zoomTarget = Math.min(this.maxZoomNow(), Math.max(this.minZoomNow(), z));
  }

  resetZoom(): void {
    this.pinchZoom = false;
    this.interiorZoomLocked = !!this.lastSnap?.you.insideBuildingId;
    if (!this.interiorZoomLocked) this.zoomTarget = 1;
  }

  getHover(): HoverTarget {
    return this.hover;
  }

  /**
   * Instant local prediction for WASD — call every frame while keys held.
   * World-space unit vector (same as intent.dir).
   */
  setLocalPrediction(dirX: number, dirY: number): void {
    if (!this.lastSnap || !this.localPosseId) return;
    const len = Math.hypot(dirX, dirY);
    for (const u of this.lastSnap.units) {
      if (u.posseId !== this.localPosseId || !u.alive) continue;
      const v = this.visuals.get(u.id);
      if (!v) continue;
      if (len < 0.01) {
        v.predicted = false;
        v.predMode = "none";
        v.predDirX = 0;
        v.predDirY = 0;
        v.moving = false;
      } else {
        v.predicted = true;
        v.predMode = "dir";
        v.predDirX = dirX / len;
        v.predDirY = dirY / len;
        v.moving = true;
      }
    }
    this.moveMarker = null;
  }

  /** Instant click-to-move prediction toward world point */
  predictClickMove(wx: number, wy: number, marker = true): void {
    if (!this.lastSnap || !this.localPosseId) return;
    // Boss to center; bodyguards predict circle around him (matches server formation)
    const mine = this.lastSnap.units.filter(
      (u) => u.posseId === this.localPosseId && u.alive,
    );
    const boss =
      mine.find((u) => u.isPlayerLeader || u.kind === "player") ?? mine[0];
    const goons = mine.filter((u) => u !== boss);
    const rad =
      goons.length <= 1 ? 0.95 : goons.length === 2 ? 1.05 : goons.length === 3 ? 1.15 : 1.28;

    if (boss) {
      const v = this.visuals.get(boss.id);
      if (v) {
        v.tx = wx;
        v.ty = wy;
        v.predicted = true;
        v.predMode = "click";
        v.predDirX = 0;
        v.predDirY = 0;
        v.moving = true;
      }
    }
    goons.forEach((u, i) => {
      const v = this.visuals.get(u.id);
      if (!v) return;
      const ang = -Math.PI / 2 + (i / Math.max(1, goons.length)) * Math.PI * 2;
      v.tx = wx + Math.cos(ang) * rad;
      v.ty = wy + Math.sin(ang) * rad;
      v.predicted = true;
      v.predMode = "click";
      v.predDirX = 0;
      v.predDirY = 0;
      v.moving = true;
    });
    this.moveMarker = marker ? { x: wx, y: wy, life: 2.5 } : null;
  }

  clearLocalPrediction(): void {
    this.moveMarker = null;
    for (const v of this.visuals.values()) {
      v.predicted = false;
      v.predMode = "none";
      v.predDirX = 0;
      v.predDirY = 0;
    }
  }

  /** Server-only shots and outcomes. Keep offscreen action from evicting local effects. */
  applyCombatFx(events: CombatFxEvent[], previous?: WorldSnapshot): void {
    const snap = this.lastSnap;
    if (!snap) return;
    const halfW = this.app.screen.width / (2*this.zoom) + 340;
    const halfH = this.app.screen.height / (2*this.zoom) + 240;
    for (const event of events) {
      const p = worldToScreen(event.x0,event.y0);
      if (!this.snapCamera && (Math.abs(this.focusX-p.sx)>halfW || Math.abs(this.focusY-p.sy)>halfH)) continue;
      this.combat.push(event, snap, previous);
      if (!this.combat.reduced && (event.kind === "shot" || event.kind === "flame")) {
        const big = event.weapon === "shotgun" || event.weapon === "tommy" || event.weapon === "minigun";
        this.streetLights.flash(event.x0,event.y0,this.time,big);
      }
    }
  }

  /** Respond on click with just the muzzle. The shot path waits for authoritative
   * line of sight, keeping speculative tracers from passing through walls. */
  playLocalShot(fromX: number, fromY: number, _toX: number, _toY: number, weapon: WeaponId): void {
    if (!this.combat.reduced && weapon !== "pipe" && weapon !== "switchblade") {
      this.streetLights.flash(fromX,fromY,this.time,false);
    }
  }

  applySnapshot(snap: WorldSnapshot): void {
    syncBossLooks(snap);
    if (!this.lastSnap) {
      for (const u of snap.units) if (u.posseId === snap.you.posseId) warmActor(modelCrewSkin(u));
    }
    if (snap.floors) this.cachedFloors = snap.floors;
    if (snap.blocked) this.cachedBlocked = snap.blocked;
    if (snap.floors || snap.blocked) this.rebuildTileLookup();

    // Layer change (enter/exit building) — teleport visuals, never walk across the map
    const prevInside = this.lastSnap?.you.insideBuildingId ?? null;
    const nextInside = snap.you.insideBuildingId ?? null;
    const layerChanged = prevInside !== nextInside;
    const restaged = snap.shootout?.wave !== this.lastSnap?.shootout?.wave;
    if (layerChanged || restaged) {
      this.combat.clear();
      this.hover = null;
    }

    const previous = layerChanged || restaged ? undefined : this.lastSnap;
    this.lastSnap = snap;
    this.localPosseId = snap.you.posseId;

    if (snap.fx?.length) this.applyCombatFx(snap.fx, previous ?? undefined);

    if (layerChanged || restaged) {
      // Drop all local prediction so we don't keep sliding
      this.moveMarker = null;
      for (const v of this.visuals.values()) {
        v.predicted = false;
        v.predMode = "none";
        v.predDirX = 0;
        v.predDirY = 0;
        v.moving = false;
      }
    }

    const me =
      snap.units.find(
        (u) => u.posseId === snap.you.posseId && (u.isPlayerLeader || u.kind === "player"),
      ) ?? snap.units.find((u) => u.posseId === snap.you.posseId);
    if (me) {
      if (layerChanged) {
        this.followX = me.x;
        this.followY = me.y;
        this.snapCamera = true;
      } else {
        const v = this.visuals.get(me.id);
        this.followX = v?.predicted ? v.x : me.x;
        this.followY = v?.predicted ? v.y : me.y;
      }
    }

    const seen = new Set<string>();
    for (const u of snap.units) {
      seen.add(u.id);
      let v = this.visuals.get(u.id);
      if (!v) {
        v = {
          x: u.x,
          y: u.y,
          tx: u.x,
          ty: u.y,
          facing: u.facing,
          phase: Math.random() * 6,
          moving: false,
          predicted: false,
          predMode: "none",
          predDirX: 0,
          predDirY: 0,
          lastServerX: u.x,
          lastServerY: u.y,
        };
        this.visuals.set(u.id, v);
      } else if (layerChanged || restaged) {
        // Instant spawn at interior / exterior — no interpolate path
        v.x = u.x;
        v.y = u.y;
        v.tx = u.x;
        v.ty = u.y;
        v.lastServerX = u.x;
        v.lastServerY = u.y;
        v.predicted = false;
        v.predMode = "none";
        v.predDirX = 0;
        v.predDirY = 0;
        v.moving = false;
        v.facing = u.facing;
      } else {
        v.lastServerX = u.x;
        v.lastServerY = u.y;
        if (!v.predicted) {
          // server targets for interpolation (locals + remotes)
          v.tx = u.x;
          v.ty = u.y;
        } else if (v.predMode === "dir") {
          // Free-move (WASD/joystick) must not visually outrun click-move.
          // Keep prediction for smoothness but cap lead over server authority.
          const err = Math.hypot(v.x - u.x, v.y - u.y);
          if (err > 0.85) {
            v.x = u.x;
            v.y = u.y;
          } else if (err > 0.12) {
            v.x += (u.x - v.x) * 0.35;
            v.y += (u.y - v.y) * 0.35;
          }
        } else if (v.predMode === "click") {
          // Never pull backward toward a lagging server position —
          // only blend if authority is ahead toward the click target.
          const myDist = Math.hypot(v.tx - v.x, v.ty - v.y);
          const srvDist = Math.hypot(v.tx - u.x, v.ty - u.y);
          const err = Math.hypot(v.x - u.x, v.y - u.y);
          if (err > 0.85 || u.route?.length) {
            // A* turns take precedence over the initial straight-line response.
            v.predicted = false;
            v.predMode = "none";
            v.tx = u.x;
            v.ty = u.y;
          } else if (srvDist + 0.12 < myDist) {
            v.x += (u.x - v.x) * 0.28;
            v.y += (u.y - v.y) * 0.28;
          }
        }
      }
    }
    for (const id of [...this.visuals.keys()]) {
      if (!seen.has(id)) {
        this.visuals.delete(id);
        const lab = this.labelPool.get(id);
        if (lab) {
          lab.destroy();
          this.labelPool.delete(id);
        }
        const gl = this.labelPool.get(id + ":g");
        if (gl) {
          gl.destroy();
          this.labelPool.delete(id + ":g");
        }
        const role = this.labelPool.get(id + ":role");
        if (role) { role.destroy(); this.labelPool.delete(id + ":role"); }
        this.weaponSprites.get(id)?.destroy();
        this.weaponSprites.delete(id);
        const spr = this.unitSprites.get(id);
        if (spr) {
          spr.destroy();
          this.unitSprites.delete(id);
        }
      }
    }

    const key = `${snap.mapRevision}:${snap.you.insideBuildingId ?? "out"}`;
    this.riding.clear();
    for (const u of snap.units) if (u.ride) this.riding.add(u.posseId);
    // Only invalidate when a prop changes state, never on each countdown tick.
    const state = key + ":" + snap.props.filter(p => p.readyIn).map(p => p.id).join(",");
    if (key !== this.mapBuiltFor && this.cachedFloors?.length) {
      this.mapBuiltFor = key;
      this.snapCamera = true;
      this.mapRedrawPending = true;
      this.drawBuildings(snap);
    }
    if (state !== this.propState) {
      this.propState = state;
      this.drawProps(snap.props);
    }
  }

  private stepPrediction(dt: number): void {
    if (!this.lastSnap || !this.localPosseId) return;
    for (const u of this.lastSnap.units) {
      if (u.posseId !== this.localPosseId || !u.alive) continue;
      const v = this.visuals.get(u.id);
      if (!v || !v.predicted) continue;
      // Match server: Speed stat drives tiles/sec (runners feel snappier)
      const speed = crewTravelSpeed(u.stats?.speed ?? 5, u.y, !!this.lastSnap.you.insideBuildingId,
        this.tileType(Math.floor(u.x), Math.floor(u.y)) === "road", u.ride?.kind);

      if (v.predMode === "dir" && (v.predDirX !== 0 || v.predDirY !== 0)) {
        // Same tiles/sec as server free-move and click-to-move (no stick boost)
        const startX = v.x, startY = v.y;
        const nx = v.x + v.predDirX * speed * dt, ny = v.y + v.predDirY * speed * dt;
        const clear = (x: number, y: number) => {
          const t = this.tileType(Math.floor(x), Math.floor(y));
          if (this.lastSnap?.you.insideBuildingId) return t && !["wall", "void"].includes(t);
          return t && ["grass","road","sidewalk","parking","door"].includes(t);
        };
        if (clear(nx, v.y)) v.x = nx;
        if (clear(v.x, ny)) v.y = ny;
        v.facing = facingFromDelta(v.predDirX, v.predDirY);
        const travel = Math.hypot(v.x - startX, v.y - startY);
        v.moving = travel > .0001;
        v.phase += strideAdvance(travel, dt, v.moving);
      } else if (v.predMode === "click") {
        const dx = v.tx - v.x;
        const dy = v.ty - v.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.05) {
          const step = Math.min(d, speed * dt);
          v.x += (dx / d) * step;
          v.y += (dy / d) * step;
          v.facing = facingFromDelta(dx, dy);
          v.moving = true;
          v.phase += strideAdvance(step, dt, true);
        } else {
          v.x = v.tx;
          v.y = v.ty;
          v.moving = false;
          v.phase += strideAdvance(0, dt, false);
          // Hold prediction until server arrives nearby, then hand off to interpolation
          const err = Math.hypot(v.x - v.lastServerX, v.y - v.lastServerY);
          if (err < 0.35) {
            v.predicted = false;
            v.predMode = "none";
          }
        }
      }
      // A stalled socket can still report OPEN. Bound both input modes to
      // the same last confirmed position so switching modes cannot teleport.
      const horizon = u.ride ? 1.45 : .7;
      const lead = Math.hypot(v.x - v.lastServerX, v.y - v.lastServerY);
      if (lead > horizon) {
        const scale = horizon / lead;
        v.x = v.lastServerX + (v.x - v.lastServerX) * scale;
        v.y = v.lastServerY + (v.y - v.lastServerY) * scale;
      }
    }
    const me = this.lastSnap.units.find(
      (u) => u.posseId === this.localPosseId && (u.isPlayerLeader || u.kind === "player"),
    );
    if (me) {
      const v = this.visuals.get(me.id);
      if (v) {
        this.followX = v.x;
        this.followY = v.y;
      }
    }
  }

  /** Smooth local units when not actively predicting (prevents teleports). */
  private interpolateLocals(dt: number): void {
    if (!this.lastSnap || !this.localPosseId) return;
    const k = 1 - Math.exp(-20 * dt);
    for (const u of this.lastSnap.units) {
      if (u.posseId !== this.localPosseId || !u.alive) continue;
      const v = this.visuals.get(u.id);
      if (!v || v.predicted) continue;
      const dx = u.x - v.x;
      const dy = u.y - v.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.001) {
        // Never leave the camera multiple blocks behind after a long frame.
        const catchUp = Math.max(k, 1 - 1.2 / dist);
        v.x += dx * catchUp;
        v.y += dy * catchUp;
        v.moving = dist > 0.04;
        if (dist > 0.03) {
          v.facing = facingFromDelta(dx, dy);
        } else {
          // Idle: trust server (combat aim / last order facing)
          v.facing = u.facing;
        }
        v.phase += strideAdvance(dist * catchUp, dt, v.moving);
      } else {
        v.moving = false;
        v.facing = u.facing;
        v.phase += strideAdvance(0, dt, false);
      }
    }
    // Camera follows even when interpolating
    const me = this.lastSnap.units.find(
      (u) => u.posseId === this.localPosseId && (u.isPlayerLeader || u.kind === "player"),
    );
    if (me) {
      const v = this.visuals.get(me.id);
      if (v && !v.predicted) {
        this.followX = v.x;
        this.followY = v.y;
      }
    }
  }

  private interpolateRemotes(dt: number): void {
    if (!this.lastSnap) return;
    const k = 1 - Math.exp(-16 * dt);
    for (const u of this.lastSnap.units) {
      if (u.posseId === this.localPosseId) continue;
      const v = this.visuals.get(u.id);
      if (!v) continue;
      const dx = u.x - v.x;
      const dy = u.y - v.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.001) {
        v.x += dx * k;
        v.y += dy * k;
        v.moving = dist > 0.05;
        if (dist > 0.03) {
          v.facing = facingFromDelta(dx, dy);
        } else {
          v.facing = u.facing;
        }
        v.phase += strideAdvance(dist * k, dt, v.moving);
      } else {
        v.moving = false;
        v.facing = u.facing;
        v.phase += strideAdvance(0, dt, false);
      }
    }
  }

  private rebuildTileLookup(): void {
    this.tileTypeAt.clear();
    for (const f of this.cachedFloors ?? []) {
      this.tileTypeAt.set(`${f.x},${f.y}`, f.type);
    }
    for (const b of this.cachedBlocked ?? []) {
      this.tileTypeAt.set(`${b.x},${b.y}`, b.type);
    }
  }

  private tileType(x: number, y: number): string | undefined {
    return this.tileTypeAt.get(`${x},${y}`);
  }

  private getInteriorBuilding(snap: WorldSnapshot): BuildingPublic | null {
    const id = snap.you.insideBuildingId;
    if (!id) return null;
    return snap.buildings.find((b) => b.id === id) ?? null;
  }

  private interiorBounds(
    b: BuildingPublic,
  ): { x0: number; y0: number; x1: number; y1: number } | null {
    if (b.ix0 == null || b.iy0 == null || b.ix1 == null || b.iy1 == null) return null;
    return { x0: b.ix0, y0: b.iy0, x1: b.ix1, y1: b.iy1 };
  }

  private drawMapViewport(snap: WorldSnapshot): void {
    const g = this.tileGfx;
    g.clear();
    const insideB = this.getInteriorBuilding(snap);
    const bounds = insideB ? this.interiorBounds(insideB) : null;
    const { sx: camSx, sy: camSy } = worldToScreen(this.followX, this.followY);
    // Keep one full zoom-out in reserve. Walking only builds the newly exposed
    // blocks. Never tessellate a street in response to a wheel or pinch event.
    this.viewportX = camSx;
    this.viewportY = camSy;
    this.viewportW = this.app.screen.width;
    this.viewportH = this.app.screen.height;
    const halfW = this.viewportW / (2 * MIN_ZOOM) + 200;
    const halfH = this.viewportH / (2 * MIN_ZOOM) + 200;
    const key = this.mapBuiltFor + "|" + this.lastLightKey;
    if (this.terrainKey !== key) {
      for (const block of this.blocks.values()) block.gfx.destroy();
      this.blocks.clear();
      this.terrainKey = key;

    }

    // ——— Indoor: full-room view, outdoors completely hidden ———
    if (insideB && bounds) {
      // Opaque night backdrop
      g.rect(camSx - halfW * 1.2, camSy - halfH * 1.2, halfW * 2.4, halfH * 2.4);
      g.fill({ color: 0x12101c });

      if (snap.shootout || snap.mission?.instanced || insideB.kind==="venue") return;
      const pad = 1;
      const x0 = bounds.x0 - pad;
      const y0 = bounds.y0 - pad;
      const x1 = bounds.x1 + pad;
      const y1 = bounds.y1 + pad;

      const inRoom = (x: number, y: number) => x >= x0 && x <= x1 && y >= y0 && y <= y1;

      // Soft carpet under the whole room footprint
      for (let y = bounds.y0; y <= bounds.y1; y++) {
        for (let x = bounds.x0; x <= bounds.x1; x++) {
          this.drawGroundTile(g, x, y, "floor", true);
        }
      }

      for (const f of this.cachedFloors ?? []) {
        if (!inRoom(f.x, f.y)) continue;
        if (f.type === "grass" || f.type === "road" || f.type === "sidewalk" || f.type === "parking")
          continue;
        this.drawGroundTile(g, f.x, f.y, f.type, true);
      }
      for (const b of this.cachedBlocked ?? []) {
        if (!inRoom(b.x, b.y)) continue;
        this.drawGroundTile(g, b.x, b.y, b.type, true);
      }

      return;
    }

    // ——— Outdoor city: combat-scene ground + day/night horizon ———
    const wf = warFactor(this.followY);
    // Phase horizon → bloodier purple-black in war zone
    const base = lerpColor(this.look.horizon, 0x160a12, wf * 0.85);
    // Keep the district wash under gaps in the terrain, but leave the
    // perimeter open to the distant city behind the playable diamond.
    const east = worldToScreen(snap.mapWidth,0);
    const south = worldToScreen(snap.mapWidth,snap.mapHeight);
    const west = worldToScreen(0,snap.mapHeight);
    g.poly([0,0,east.sx,east.sy,south.sx,south.sy,west.sx,west.sy]).fill(base);

    this.street.drawWater(g, this.look);
    const radius = Math.ceil(halfW / TILE_W + halfH / TILE_H);
    const keep = new Set<string>();
    const bx0 = Math.max(0, Math.floor((this.followX - radius) / BLOCK) * BLOCK);
    const by0 = Math.max(0, Math.floor((this.followY - radius) / BLOCK) * BLOCK);
    const bx1 = Math.min(snap.mapWidth, this.followX + radius);
    const by1 = Math.min(snap.mapHeight, this.followY + radius);
    for (let by = by0; by < by1; by += BLOCK) {
      for (let bx = bx0; bx < bx1; bx += BLOCK) {
        const p = worldToScreen(bx + BLOCK / 2, by + BLOCK / 2);
        if (Math.abs(p.sx - camSx) > halfW + BLOCK * TILE_W / 2 ||
            Math.abs(p.sy - camSy) > halfH + BLOCK * TILE_H / 2) continue;
        const id = bx + "," + by;
        keep.add(id);
        if (this.blocks.has(id)) continue;
        const block = new Graphics();
        this.blocks.set(id, { gfx: block, ...p });
        this.terrain.addChild(block);
        this.drawBlock(block, bx, by);
      }
    }
    for (const [id, block] of this.blocks) {
      if (keep.has(id)) continue;
      block.gfx.destroy();
      this.blocks.delete(id);
    }
  }

  private drawBlock(g: Graphics, bx: number, by: number): void {
    for (let y = by; y < by + BLOCK; y++) {
      for (let x = bx; x < bx + BLOCK; x++) {
        const type = this.tileType(x, y);
        if (!type || type === "void") continue;
        const room=VENUE_ROOM;
        if (x>=room.x-1 && x<=room.x+room.w && y>=room.y-1 && y<=room.y+room.h) continue;
        // The club interior uses otherwise empty water tiles on the private layer.
        if (x>=TWISTER.x-1 && x<=TWISTER.x+TWISTER.w && y>=TWISTER.y-1 && y<=TWISTER.y+TWISTER.h) continue;
        if (type === "floor" || type === "bar" || type === "shop" || type === "hospital" || type === "gym") {
          this.drawGroundTile(g, x, y, "parking");
        } else if (x >= QUAY_X && type === "parking") {
          drawPier(g, x, y, this.look);
        } else {
          this.drawGroundTile(g, x, y, type === "wall" ? "sidewalk" : type);
          if ((x===0 || y===0) && x < QUAY_X) parapet(g,x,y);
          if (type === "road" || type === "sidewalk" || type === "parking" || type === "grass") {
            this.drawStreetDressing(g, x, y, type);
          }
        }
      }
    }
  }

  /**
   * Textured or solid fill for an iso diamond.
   * No pad with textures (pad + double-draw = zoom-dependent stitching).
   * Texture matrix is shared globally so shared edges sample continuously.
   */
  private fillIsoDiamond(
    g: Graphics,
    sx: number,
    sy: number,
    hw: number,
    hh: number,
    pad: number,
    color: number,
    texId: string | null,
    alpha = 1,
  ): void {
    const tex = texId && texturesReady() ? worldTexture(texId) : null;
    // Solid fills may use slight pad to kill 1px gaps; textured fills use exact diamonds
    const p = tex ? 0 : pad;
    g.poly([
      sx,
      sy - p * 0.5,
      sx + hw + p,
      sy + hh,
      sx,
      sy + TILE_H + p * 0.5,
      sx - hw - p,
      sy + hh,
    ]);
    if (tex) {
      // Explicit global space is essential: local bounds would repeat the texture per diamond.
      g.fill({
        texture: tex,
        matrix: isoTileMatrix(),
        textureSpace: "global",
        color,
        alpha,
      });
    } else {
      g.fill({ color, alpha });
    }
  }

  private drawGroundTile(g: Graphics, x: number, y: number, type: string, indoor = false): void {
    const { sx, sy } = worldToScreen(x, y);
    const hw = TILE_W / 2;
    const hh = TILE_H / 2;
    const war = indoor ? 0 : warFactor(y + 0.5);
    const seed = (x * 17 + y * 31) >>> 0;
    const bright = indoor ? 1 : this.look.groundBright;
    const wet = indoor ? 0 : this.look.wet;
    const neonBoost = indoor ? 0 : Math.max(0.2, this.look.neon);
    // Tile center in world space for continuous noise (not discrete per-tile tones)
    const wx = x + 0.5;
    const wy = y + 0.5;
    const cx = sx;
    const cy = sy + hh;
    // Global texture coordinates keep shared tile edges continuous under movement and zoom.
    const texKey: string | null = indoor ? null : groundTexForType(type);

    let color = 0x2a2840;
    if (type === "road") {
      color = asphaltColor(wx, wy, wet, war, bright);
    } else if (type === "sidewalk") {
      color = sidewalkColor(wx, wy, war, bright);
    } else if (type === "parking") {
      color = shade(lerpColor(0x222028, 0x1a181e, asphaltNoise(wx, wy) * 0.4), bright);
      if (war > 0) color = lerpColor(color, 0x1a1416, war * 0.4);
    } else if (type === "wall") color = indoor ? 0x17141a : 0x2c2638;
    else if (type === "floor")
      color = indoor ? ((x + y) % 2 === 0 ? 0x3a2e38 : 0x322830) : 0x342c38;
    else if (type === "door") color = indoor ? 0x183733 : 0x9a6230;
    else if (type === "bar") color = 0x5a2848;
    else if (type === "shop") color = 0x283858;
    else if (type === "hospital") color = 0x304858;
    else if (type === "gym") color = 0x3a3430;
    else if (type === "void") color = 0x0a0812;
    else if (type === "grass") {
      // Vacant lot dirt with olive scrub — not flat purple void
      const t = asphaltNoise(wx * 0.8, wy * 0.8);
      color = shade(lerpColor(0x1a1e18, 0x24281e, t * 0.55), bright);
      if (war > 0) color = lerpColor(color, 0x1a1410, war * 0.4);
    }

    // ——— ROAD: oversized diamond kills iso seams (continuous asphalt sheet) ———
    if (type === "road") {
      // Expand ~2px past tile edge so neighbors blend; no stroke ever
      const pad = 2.2;
      this.fillIsoDiamond(g, sx, sy, hw, hh, texKey ? 0 : pad, texKey ? shade(wet > .2 ? 0xc6c5d7 : 0xdaccc4, bright) : color, texKey);

      // Continuous grit: world-noise speckles (same field across tile boundaries)
      const grit = asphaltGrit(wx, wy);
      if (grit > 0.62) {
        const gx = cx + (asphaltNoise(wx + 2, wy) - 0.5) * 18;
        const gy = cy + (asphaltNoise(wx, wy + 2) - 0.5) * 8;
        g.ellipse(gx, gy, 2.2 + grit * 2, 1 + grit);
        g.fill({ color: 0x0c0c12, alpha: 0.12 + grit * 0.1 });
      }
      if (grit < 0.28) {
        g.ellipse(cx + (grit - 0.14) * 40, cy + 1, 3, 1.3);
        g.fill({ color: 0x323240, alpha: 0.08 });
      }

      // A broken rim and short reflected glints keep standing water from
      // forming a regular dotted grid when seen from a distance.
      if (wet > .2 && grit > .72 && asphaltNoise(wx*.55,wy*.55) > .47) {
        const r=7+asphaltNoise(wy,wx)*12;
        const x0=cx+(grit-.82)*20, y0=cy+asphaltNoise(wx,wy)*5-2;
        const neon=grit>.84?0xffc476:0xfe7263;
        g.poly([x0-r,y0,x0-r*.4,y0-r*.31,x0+r*.25,y0-r*.24,x0+r*.46,y0-r*.3,
          x0+r,y0,x0+r*.78,y0+r*.17,x0+r*.26,y0+r*.11,x0-r*.18,y0+r*.35,x0-r*.84,y0+r*.22])
          .fill({color:0x555463,alpha:wet*.48}).stroke({color:0x869dd6,width:.74,alpha:wet*.47});
        g.moveTo(x0-r*.84,y0+.6).lineTo(x0-r*.27,y0+.4).moveTo(x0-2,y0-2).lineTo(x0+r*.41,y0-2)
          .stroke({width:.96,color:neon,alpha:wet*neonBoost*.62});
      }

      // Cracks — sparse, world-noise driven (branching hairlines)
      if (asphaltNoise(wx * 0.9, wy * 1.1) > 0.78) {
        const ox = (asphaltGrit(wx, wy) - 0.5) * 12;
        g.moveTo(cx - 11 + ox, cy - 4);
        g.lineTo(cx - 2 + ox, cy + 1);
        g.lineTo(cx + 9 + ox, cy - 0.5);
        g.stroke({ color: 0x06060a, width: 1.05, alpha: 0.42 });
        if (asphaltGrit(wx + 1, wy) > 0.55) {
          g.moveTo(cx - 2 + ox, cy + 1);
          g.lineTo(cx + 2 + ox, cy + 5);
          g.stroke({ color: 0x06060a, width: 0.8, alpha: 0.28 });
        }
      }

      // Oil stain — rare
      if (asphaltNoise(wx * 1.4, wy * 1.4) > 0.88) {
        g.ellipse(cx - 2, cy + 2, 9, 3.5);
        g.fill({ color: 0x080a10, alpha: 0.42 });
        if (wet > 0.2) {
          g.ellipse(cx - 3, cy + 1.5, 5, 1.8);
          g.fill({ color: 0x304860, alpha: 0.12 * wet });
        }
      }
      // Blood — war zone only, rare
      if (war > 0.35 && asphaltGrit(wx + 5, wy) > 0.82) {
        g.ellipse(cx + 3, cy, 5.5, 2.4);
        g.fill({ color: 0x6a1820, alpha: 0.45 });
      }
      // Continuous edge and a dark gutter against each raised sidewalk.
      for (const sign of [-1,1]) for (const side of [-1,1]) {
        const t=this.tileType(x+(side===1?sign:0),y+(side===-1?sign:0));
        if(t!=="sidewalk") continue;
        const ex=sx+hw*side*sign, ey=cy+hh*sign;
        // Keep the bevel inside the road so the next block cannot paint
        // over the lit lip. The far curb exposes its vertical face.
        const step = sign < 0 ? 4 : 2;
        g.moveTo(sx,ey-sign*step).lineTo(ex,cy-sign*step)
          .stroke({color:0x060913,width:step+3,alpha:.76});
        g.moveTo(sx,ey-sign*1.7).lineTo(ex,cy-sign*1.7)
          .stroke({color:side>0?0x555261:0x34374a,width:3.4});
        g.moveTo(sx,ey-sign*.65).lineTo(ex,cy-sign*.65)
          .stroke({color:wet>.2?0xadd3ed:0xd8c9bc,width:1.25,alpha:.44+grit*.34});
      }
      return;
    }

    // Non-road: textured diamond (sidewalk / grass / parking / interior floors)
    const pad = type === "sidewalk" || type === "grass" ? 1.4 : type === "parking" ? 1.2 : 0;
    const floorTex =
      indoor && type === "floor"
        ? null // set by interior chrome
        : texKey;
    this.fillIsoDiamond(g, sx, sy, hw, hh, floorTex ? 0 : pad, floorTex ? shade(type === "grass" ? 0xb1b6ad : type === "parking" ? 0xacacc6 : 0xc5c6e6, bright) : color, floorTex);

    if (type === "parking") {
      if ((x + y) % 3 === 0) {
        g.moveTo(cx - 10, cy - 3);
        g.lineTo(cx + 10, cy + 5);
        g.stroke({ color: 0xc0a840, width: 1.5, alpha: 0.28 });
      }
    } else if (type === "grass") {
      // Weed clumps
      if (asphaltGrit(wx, wy) > 0.55) {
        const gx = cx + (asphaltNoise(wx + 1, wy) - 0.5) * 12;
        const gy = cy + (asphaltGrit(wx, wy + 1) - 0.5) * 6;
        g.moveTo(gx, gy + 2);
        g.lineTo(gx - 2, gy - 4);
        g.lineTo(gx + 1, gy - 2);
        g.lineTo(gx + 3, gy - 5);
        g.lineTo(gx + 1, gy + 2);
        g.fill({ color: 0x2a4030, alpha: 0.55 });
      }
      if (seed % 5 === 0) {
        g.circle(cx - 3, cy, 1.4);
        g.fill({ color: 0x3a5038, alpha: 0.4 });
        g.circle(cx + 2, cy + 1, 1.1);
        g.fill({ color: 0x2a3828, alpha: 0.35 });
      }
      // Dirt patch / bare earth
      if (asphaltNoise(wx * 0.6, wy * 0.6) > 0.7) {
        g.ellipse(cx, cy + 1, 8, 3.5);
        g.fill({ color: 0x2a2418, alpha: 0.28 });
      }
    } else if (type === "door" && !indoor) {
      g.roundRect(sx - 5, sy + 2, 10, 12, 1);
      g.fill({ color: 0x5a3018 });
    }
  }

  /** Decorative street clutter — manholes, drains, cones, trash (no collision). */
  private drawStreetDressing(g: Graphics, x: number, y: number, type: string): void {
    const seed = (x * 73 + y * 149) >>> 0;
    const { sx, sy } = worldToScreen(x + 0.5, y + 0.5);
    const war = warFactor(y);


    // Manhole covers on roads (combat-scene circular lids) — sparse
    if (type === "road" && seed % 41 === 0) {
      g.ellipse(sx, sy + 2, 8, 4);
      g.fill({ color: 0x000000, alpha: 0.35 });
      g.ellipse(sx, sy + 1, 7.5, 3.6);
      g.fill({ color: 0x1a1c24, alpha: 0.92 });
      g.ellipse(sx, sy + 1, 6, 2.8);
      g.stroke({ color: 0x4a4c58, width: 1.1, alpha: 0.75 });
      // Cross bars
      g.moveTo(sx - 5, sy + 1);
      g.lineTo(sx + 5, sy + 1);
      g.stroke({ color: 0x2a2c34, width: 1, alpha: 0.7 });
      g.moveTo(sx, sy - 1.5);
      g.lineTo(sx, sy + 3.5);
      g.stroke({ color: 0x2a2c34, width: 1, alpha: 0.55 });
      // Bolt dots
      for (const [bx, by] of [
        [-3.5, 0],
        [3.5, 0],
        [0, -1.2],
        [0, 2.2],
      ] as const) {
        g.circle(sx + bx, sy + 1 + by, 0.7);
        g.fill({ color: 0x3a3c48, alpha: 0.7 });
      }
    }

    // Storm drain grates — rare
    if (type === "road" && seed % 47 === 4) {
      g.rect(sx - 7, sy, 14, 5);
      g.fill({ color: 0x0c0c12, alpha: 0.75 });
      for (let i = -2; i <= 2; i++) {
        g.rect(sx + i * 2.6 - 0.6, sy + 0.5, 1.2, 4);
        g.fill({ color: 0x2a2c34, alpha: 0.55 });
      }
    }

    if (isStreetLamp(x, y, type)) drawStreetLamp(g, x, y);

    // Traffic cone
    if (type === "sidewalk" && seed % 127 === 3) {
      g.ellipse(sx, sy + 4, 5, 2);
      g.fill({ color: 0x000000, alpha: 0.3 });
      g.moveTo(sx, sy - 10);
      g.lineTo(sx + 5, sy + 3);
      g.lineTo(sx - 5, sy + 3);
      g.closePath();
      g.fill({ color: 0xff6020 });
      g.rect(sx - 3, sy - 4, 6, 2.5);
      g.fill({ color: 0xf0f0f0, alpha: 0.9 });
    }

    // Trash bag / pile
    if (type === "sidewalk" && seed % 17 === 5) {
      g.ellipse(sx, sy + 3, 6, 2.5);
      g.fill({ color: 0x000000, alpha: 0.3 });
      g.ellipse(sx, sy - 1, 5, 5);
      g.fill({ color: 0x1a1a1a });
      g.ellipse(sx - 1, sy - 3, 2, 1.5);
      g.fill({ color: 0x3a3a3a, alpha: 0.5 });
      if (seed % 2 === 0) {
        g.ellipse(sx + 4, sy + 1, 3.5, 3);
        g.fill({ color: 0x222018 });
      }
    }

    // Cardboard box / crate (sidewalk clutter)
    if (type === "sidewalk" && seed % 31 === 11) {
      g.ellipse(sx, sy + 3, 5, 2);
      g.fill({ color: 0x000000, alpha: 0.25 });
      g.rect(sx - 5, sy - 4, 10, 7);
      g.fill({ color: 0x6a5030 });
      g.rect(sx - 5, sy - 4, 10, 2);
      g.fill({ color: 0x8a6840, alpha: 0.7 });
    }

    // Fire hydrants: map props only (1–2 per block) — no sidewalk seed spam
    // (seed % N hydrants stacked into vertical columns along iso sidewalks)

    // War-zone debris / shell casings pile
    if (war > 0.3 && type === "road" && seed % 11 === 2) {
      g.rect(sx - 4, sy, 8, 3);
      g.fill({ color: 0x4a4038, alpha: 0.55 });
      g.rect(sx + 2, sy - 2, 4, 4);
      g.fill({ color: 0x3a3028, alpha: 0.45 });
      g.circle(sx - 3, sy + 1, 1);
      g.fill({ color: 0xc0a040, alpha: 0.4 });
    }

    // ——— Vacant lots (grass tiles): garbage, rubble, weeds, junk ———
    if (type === "grass") {
      // Scattered trash bags
      if (seed % 13 === 2) {
        g.ellipse(sx, sy + 3, 6, 2.5);
        g.fill({ color: 0x000000, alpha: 0.28 });
        g.ellipse(sx - 1, sy - 1, 5, 5);
        g.fill({ color: 0x1a1a1a });
        g.ellipse(sx + 3, sy + 1, 3.5, 3);
        g.fill({ color: 0x222018 });
      }
      // Cardboard / crate junk
      if (seed % 17 === 5) {
        g.ellipse(sx, sy + 3, 5, 2);
        g.fill({ color: 0x000000, alpha: 0.22 });
        g.rect(sx - 6, sy - 3, 11, 7);
        g.fill({ color: 0x5a4030, alpha: 0.85 });
        g.rect(sx - 5, sy - 4, 9, 2);
        g.fill({ color: 0x7a5840, alpha: 0.6 });
      }
      // Broken pallet / wood scraps
      if (seed % 19 === 7) {
        g.rect(sx - 8, sy, 16, 3);
        g.fill({ color: 0x4a3828, alpha: 0.55 });
        g.rect(sx - 6, sy - 2, 3, 7);
        g.fill({ color: 0x3a2a1c, alpha: 0.5 });
        g.rect(sx + 2, sy - 1, 3, 6);
        g.fill({ color: 0x3a2a1c, alpha: 0.45 });
      }
      // Rubble pile / bricks
      if (seed % 11 === 3) {
        g.ellipse(sx, sy + 2, 8, 3.5);
        g.fill({ color: 0x000000, alpha: 0.2 });
        g.rect(sx - 5, sy - 2, 4, 3);
        g.fill({ color: 0x5a4840, alpha: 0.7 });
        g.rect(sx - 1, sy - 3, 5, 4);
        g.fill({ color: 0x4a3a34, alpha: 0.65 });
        g.rect(sx + 3, sy - 1, 3, 3);
        g.fill({ color: 0x6a5850, alpha: 0.55 });
      }
      // Shopping cart corpse / metal junk
      if (seed % 29 === 11) {
        g.ellipse(sx, sy + 3, 7, 2.5);
        g.fill({ color: 0x000000, alpha: 0.25 });
        g.rect(sx - 6, sy - 6, 12, 8);
        g.stroke({ color: 0x6a7080, width: 1.2, alpha: 0.55 });
        g.circle(sx - 4, sy + 2, 2.5);
        g.stroke({ color: 0x5a6070, width: 1, alpha: 0.5 });
        g.circle(sx + 4, sy + 2, 2.5);
        g.stroke({ color: 0x5a6070, width: 1, alpha: 0.5 });
      }
      // Tire
      if (seed % 23 === 9) {
        g.ellipse(sx, sy + 1, 7, 3.5);
        g.fill({ color: 0x0a0a10, alpha: 0.75 });
        g.ellipse(sx, sy + 1, 4, 2);
        g.fill({ color: 0x1a1a22, alpha: 0.6 });
      }
      // Bottle / can glints
      if (seed % 7 === 1) {
        g.rect(sx + 2, sy - 2, 2, 5);
        g.fill({ color: 0x40a060, alpha: 0.45 });
        g.circle(sx - 3, sy + 1, 1.5);
        g.fill({ color: 0xc0c8d0, alpha: 0.4 });
      }
      // Chain-link fence hint on lot edges (sparse posts)
      if (seed % 31 === 0) {
        g.rect(sx - 1, sy - 14, 2, 16);
        g.fill({ color: 0x4a5060, alpha: 0.45 });
        g.moveTo(sx - 6, sy - 12);
        g.lineTo(sx + 6, sy - 8);
        g.stroke({ color: 0x5a6070, width: 0.8, alpha: 0.3 });
      }
      // Dead bush / scrub
      if (seed % 15 === 4) {
        g.ellipse(sx, sy + 2, 6, 2.5);
        g.fill({ color: 0x000000, alpha: 0.2 });
        for (let i = 0; i < 5; i++) {
          const a = -0.8 + i * 0.4;
          g.moveTo(sx, sy);
          g.lineTo(sx + Math.sin(a) * 8, sy - 6 - (i % 2) * 3);
          g.stroke({ color: 0x3a3428, width: 1.2, alpha: 0.5 });
        }
      }
    }
  }

  /**
   * Full-viewport dual-layer rain (screen space).
   * Layer A: short soft drizzle, slow fall, light wind left.
   * Layer B: long bright streaks, faster fall, stronger wind right — different flow.
   */
  private drawWeather(snap: WorldSnapshot): void {
    const g = this.rainGfx;
    g.clear();
    g.position.set(0, 0);
    g.scale.set(1);
    g.rotation = 0;
    const crossing=snap.mission?.id==="neon_crossfire";
    if ((snap.you.insideBuildingId && !crossing) || this.combat.reduced) return;

    const rainScale = crossing ? 1 : this.look.rain;
    if (rainScale < 0.05) return;

    const canvas = this.app.canvas as HTMLCanvasElement;
    const w = Math.max(
      64,
      canvas.clientWidth || this.app.screen.width || this.app.screen.width,
    );
    const h = Math.max(
      64,
      canvas.clientHeight || this.app.screen.height || this.app.screen.height,
    );
    const t = this.time;
    const storm = rainScale > 1;

    const alphaMul = Math.min(1.15, rainScale);

    type LayerOpts = {
      colStep: number;
      rows: number;
      /** Vertical fall speed (px/s) */
      fallSpeed: number;
      /** Horizontal wind drift (px/s) — sign = direction */
      wind: number;
      /** Base diagonal slant (px of X per streak) */
      slant: number;
      /** Extra slant jitter from wind sway */
      sway: number;
      swayHz: number;
      lenMin: number;
      lenMax: number;
      width: number;
      alpha: number;
      color: number;
      seed: number;
      /** Phase offset so layers don't sync vertically */
      phaseOff: number;
    };

    const drawLayer = (opts: LayerOpts) => {
      const cols = Math.ceil(w / opts.colStep) + 3;
      const span = h + opts.lenMax + 80;
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < opts.rows; r++) {
          const i = c * 31 + r * 17 + opts.seed;
          const h1 = ((i * 1103515245 + 12345) >>> 0) / 0xffffffff;
          const h2 = (Math.imul(i ^ (i >>> 3), 0x9e3779b1) >>> 0) / 0xffffffff;
          // Independent vertical phase per streak
          const fall = ((t * opts.fallSpeed + h1 * span + opts.phaseOff + r * (span / opts.rows)) %
            span) -
            40;
          // Wind + slow lateral sway (layers differ in sign/hz so they don't lock step)
          const windX = t * opts.wind + Math.sin(t * opts.swayHz + h2 * 6.28) * opts.sway;
          const baseX = ((c * opts.colStep + h2 * opts.colStep + windX) % (w + 40) + w + 40) % (w + 40) - 20;
          const len = opts.lenMin + h1 * (opts.lenMax - opts.lenMin);
          // Slant follows wind direction slightly
          const slant = opts.slant + (opts.wind > 0 ? 2 : -2) * h2;
          const a = opts.alpha * alphaMul * (0.75 + h2 * 0.35);
          g.moveTo(baseX, fall);
          g.lineTo(baseX + slant, fall + len);
          g.stroke({
            color: opts.color,
            width: opts.width,
            alpha: a,
          });
        }
      }
    };

    // ——— Layer A: distant sheet — short, soft, slow, drift LEFT ———
    drawLayer({
      colStep: storm ? 8 : 10,
      rows: storm ? 5 : 4,
      fallSpeed: storm ? 180 : 120,
      wind: storm ? -28 : -18,
      slant: storm ? -3 : -2,
      sway: 6,
      swayHz: 0.7,
      lenMin: storm ? 10 : 8,
      lenMax: storm ? 18 : 14,
      width: 0.95,
      alpha: 0.16,
      color: 0x7898d4,
      seed: 17,
      phaseOff: 55,
    });

    // ——— Layer B: near streaks — LONG, faster, steeper, drift RIGHT ———
    drawLayer({
      colStep: storm ? 11 : 15,
      rows: storm ? 6 : 5,
      fallSpeed: storm ? 480 : 350,
      wind: storm ? -80 : -55,
      slant: storm ? -5 : -3,
      sway: 7,
      swayHz: 1.35,
      lenMin: storm ? 16 : 8,
      lenMax: storm ? 38 : 24,
      width: storm ? 1.32 : 1.1,
      alpha: 0.23,
      color: 0x9ebefa,
      seed: 91,
      phaseOff: 0,
    });

    // Occasional very long “sheet” streaks on layer B only (storm / heavy rain)
    if (rainScale > 0.7) {
      const n = storm ? 14 : 8;
      for (let i = 0; i < n; i++) {
        const h1 = ((i * 2654435761 + 99) >>> 0) / 0xffffffff;
        const h2 = ((i * 2246822519) >>> 0) / 0xffffffff;
        const span = h + 120;
        const fall = ((t * (storm ? 480 : 340) + h1 * span + 20) % span) - 30;
        const windX = -t * (storm ? 48 : 32) + Math.sin(t * 0.9 + i) * 10;
        const px = ((h2 * w + windX) % (w + 60) + w + 60) % (w + 60) - 30;
        const len = 48 + h1 * 40;
        g.moveTo(px, fall);
        g.lineTo(px - 8 - h2 * 6, fall + len);
        g.stroke({
          color: 0xf0f8ff,
          width: 1.1,
          alpha: (0.07 + h2 * 0.05) * alphaMul,
        });
      }
    }

  }

  private drawBuildings(snap: WorldSnapshot): void {
    this.moored?.destroy({texture:true,textureSource:true});
    this.moored=undefined;
    this.deck.visible=false;
    this.venue?.destroy({texture:true,textureSource:true});
    this.venue=undefined;
    this.raidRoom.clear();
    this.crossing.clear();
    const g = this.buildingGfx;
    g.clear();
    for (const t of this.buildingLabelPool) t.destroy();
    this.buildingLabelPool = [];
    this.overlayLayer.removeChildren();
    for (const c of this.buildingVisuals.values()) c.destroy({ children: true });
    this.buildingVisuals.clear();
    this.fadedBuildings.clear();

    // Full indoor room presentation — no exterior skyline
    if (snap.you.insideBuildingId) {
      // Hide outdoor prop sprites indoors
      for (const spr of this.propSprites.values()) spr.visible = false;
      this.propGfx.clear();
      this.drawInteriorChrome(snap);
      return;
    }

    this.drawZoneDivider(g);
    this.moored=yacht(false);
    this.buildingLayer.addChild(this.moored);

    const buildings = [...snap.buildings]
      .filter((b) => b.ex0 != null && b.kind!=="venue")
      .sort((a, b) => a.ex0! + a.ey0! - (b.ex0! + b.ey0!));

    for (const b of buildings) {
      const container = new Container();
      const facade = new Graphics();
      container.addChild(facade);
      this.buildingLayer.addChild(container);
      drawArchitecture(facade, b, this.look, container);
      this.buildingVisuals.set(b.id, container);

    }
  }

  /**
   * Interior floor chrome only. Building *title* is a fixed HTML HUD (#interiorPlace)
   * — world-space titles cluttered the room and drifted with the camera.
   */
  private drawIsoFloorWashForCrossing(bounds:{x0:number;y0:number;x1:number;y1:number}) {
    const p=worldToScreen((bounds.x0+bounds.x1+1)/2,(bounds.y0+bounds.y1+1)/2);
    const g=this.buildingGfx;
    for(const side of [-1,1]){
      g.poly([-414,-181,-336,-181,414,94,414,181,336,181,-414,-94].map((v,i)=>i%2?p.sy+v*side:p.sx+v))
        .fill(0x27263c);
      for (const shift of [-2,2]){
        for (const end of [-1,1]){
          g.moveTo(p.sx+end*152,p.sy+side*end*76+shift)
            .lineTo(p.sx+end*414,p.sy+side*end*207+shift).stroke({color:0xab8049,width:1.8});
        }
      }
    }
  }

  private drawInteriorChrome(snap: WorldSnapshot): void {
    const b = this.getInteriorBuilding(snap);
    if (!b) return;
    const bounds = this.interiorBounds(b);
    if (!bounds) return;

    if (snap.shootout) return drawRex(this.buildingGfx, bounds);
    const kind = b.kind ?? "";
    const isTwister = b.id === "club_neon" || kind === "club" || /titty|twister/i.test(b.name);
    if (kind==="venue") {
      const aboard=b.id===DAYDREAM.id;
      this.venue=aboard?yacht(true):venueInterior(b);
      this.buildingLayer.addChild(this.venue);
      if(aboard){
        this.deck.visible=true;
        this.buildingLayer.addChild(this.deck);
      }
    }
    else if (snap.mission?.vault) this.vault.setRoom(bounds.x0,bounds.y0,snap.mission.vault);
    else if (snap.mission?.id==="neon_crossfire") {
      // An untextured crossing remains playable on a missing or slow asset.
      this.drawIsoFloorWashForCrossing(bounds);
      this.crossing.show(bounds);
    }
    else if (snap.mission?.instanced) this.raidRoom.show(snap.mission.id, bounds);
    else if (isTwister) this.drawIsoFloorWash(this.buildingGfx, bounds, 0x290f26, 0x190e22, .74, "club_carpet");
    else if (kind === "bar" || /nail|bar/i.test(b.name)) this.drawBarInteriorDecor(bounds);
    else if (kind === "gym" || /temple|gym/i.test(b.name)) this.drawGymInteriorDecor(bounds);
    else if (kind === "hospital" || /doc|stitch/i.test(b.name)) this.drawHospitalInteriorDecor(bounds);
    else if (kind === "shop" || /pawn|ammo|liquor/i.test(b.name))
      this.drawShopInteriorDecor(bounds, b.id === "shop_liquor" || /liquor/i.test(b.name));
    else if (kind === "safehouse" || /crash|pad/i.test(b.name)) this.drawSafehouseInteriorDecor(bounds);
    else if (kind === "warehouse" || kind === "garage" || kind === "coldstore")
      this.drawWarehouseInteriorDecor(bounds, kind);
    else if (kind === "church") this.drawChurchInteriorDecor(bounds);
    else this.drawGenericInteriorDecor(bounds);

    if (b.exitX != null && b.exitY != null) {
      const back = snap.mission?.instanced && b.exitY < bounds.y0;
      const p = worldToScreen(b.exitX+.5, b.exitY+(back ? 1 : .5));
      this.exitSign.position.set(p.sx,p.sy-(back ? 60 : 4));
      this.overlayLayer.addChild(this.exitSign);
    }
  }

  /** One sign for pointer, touch and keyboard users, including private rooms. */
  private updateExitSign(): void {
    if (!this.exitSign.parent) return;
    this.exitSign.scale.set(Math.max(.52,1/this.zoom));
    const focused = this.hover?.kind === "building";
    if (focused === this.exitFocused) return;
    this.exitFocused = focused;
    const ink = focused ? 0x08231e : 0xc2ffdc;
    this.exitWord.style.fill = ink;
    const plate = this.exitPlate.clear();
    plate.roundRect(-33,-11,66,26,6).fill({color:0x080d12,alpha:.8});
    plate.roundRect(-33,-13,66,26,6).fill(focused ? 0x83ffbd : 0x102d29)
      .stroke({color:focused ? 0xe4ffec : 0x6be5a8,width:1.4});
    plate.moveTo(-19,-7).lineTo(-25,-7).lineTo(-25,7).lineTo(-19,7)
      .moveTo(-21,0).lineTo(-11,0).moveTo(-15,-4).lineTo(-11,0).lineTo(-15,4)
      .stroke({width:1.9,color:ink,join:"round",cap:"round"});
  }

  /**
   * Room floor as **one** iso quad (not per-tile diamonds) so textures don't stitch.
   */
  private drawIsoFloorWash(
    g: Graphics,
    bounds: { x0: number; y0: number; x1: number; y1: number },
    c0: number,
    c1: number,
    alpha = 0.55,
    texId: string | null = null,
  ): void {
    const c00 = worldToScreen(bounds.x0, bounds.y0);
    const c10 = worldToScreen(bounds.x1 + 1, bounds.y0);
    const c01 = worldToScreen(bounds.x0, bounds.y1 + 1);
    const c11 = worldToScreen(bounds.x1 + 1, bounds.y1 + 1);
    const pts = [c00.sx, c00.sy, c10.sx, c10.sy, c11.sx, c11.sy, c01.sx, c01.sy];
    const tex = texId && texturesReady() ? worldTexture(texId) : null;
    g.poly(pts);
    if (tex) {
      // Constant world UV scale: plank size stays the same in every room.
      const mat = floorTextureMatrix();
      g.fill({
        texture: tex,
        matrix: mat,
        textureSpace: "global",
        color: 0xffffff,
        alpha: Math.min(1, alpha + 0.25),
      });
      g.poly(pts);
      g.fill({ color: c0, alpha: 0.18 });
    } else {
      g.fill({ color: c0, alpha });
    }
    // Contact shadows recede from the walls. A dark cut edge grounds the open sides.
    for (const corner of [c01,c10]) {
      for (const depth of [4,10,18]) {
        g.poly([c00.sx,c00.sy,corner.sx,corner.sy,corner.sx,corner.sy+depth,c00.sx,c00.sy+depth])
          .fill({color:0x120d13,alpha:.15});
      }
      g.poly([corner.sx,corner.sy,c11.sx,c11.sy,c11.sx,c11.sy+8,corner.sx,corner.sy+8]).fill(0x110e12);
      g.moveTo(corner.sx,corner.sy).lineTo(c11.sx,c11.sy).stroke({width:1,color:0x9b7957,alpha:.55});
    }
    // Subtle checker wash without hard tile edges (large soft blotches)
    const hw = TILE_W / 2;
    for (let y = bounds.y0; y <= bounds.y1; y += 2) {
      for (let x = bounds.x0 + (y % 4 === 0 ? 0 : 1); x <= bounds.x1; x += 2) {
        const { sx, sy } = worldToScreen(x, y);
        g.poly([
          sx,
          sy + 2,
          sx + hw * 0.7,
          sy + TILE_H / 2,
          sx,
          sy + TILE_H - 2,
          sx - hw * 0.7,
          sy + TILE_H / 2,
        ]);
        g.fill({ color: c1, alpha: 0.06 });
      }
    }
  }

  /** Soft wall strip along north edge of an interior room (shared UV matrix). */
  private drawInteriorWallStrip(
    g: Graphics,
    bounds: { x0: number; y0: number; x1: number; y1: number },
    texId: string | null,
    wash: number,
  ): void {
    const tex = texId && texturesReady() ? worldTexture(texId) : null;
    const origin = worldToScreen(bounds.x0, bounds.y0);
    const east = worldToScreen(bounds.x1 + 1, bounds.y0);
    const west = worldToScreen(bounds.x0, bounds.y1 + 1);
    const height = 92;
    for (const [a, b, tint] of [[west, origin, 0xa49fa6], [origin, east, 0xd0c2b5]] as const) {
      const pts = [a.sx, a.sy, b.sx, b.sy, b.sx, b.sy-height, a.sx, a.sy-height];
      g.poly(pts);
      if (tex) {
        const mat = wallFaceMatrix().clone();
        const span = tex.width * Math.max(1, Math.round((b.sx-a.sx)/137));
        mat.set((b.sx-a.sx)/span, (b.sy-a.sy)/span, 0, height/tex.height, a.sx, a.sy-height);
        g.fill({ texture: tex, textureSpace: "global", matrix: mat, color: tint });
      } else g.fill({ color: wash, alpha: .95 });
      g.moveTo(a.sx,a.sy-3).lineTo(b.sx,b.sy-3).stroke({color:0xa27b61,width:2,alpha:.6});
      g.moveTo(a.sx,a.sy-height).lineTo(b.sx,b.sy-height).stroke({color:0xb7a292,width:4});
      g.moveTo(a.sx,a.sy).lineTo(b.sx,b.sy).stroke({color:0x070a11,width:5,alpha:.8});
    }
  }

  private drawBarInteriorDecor(bounds: {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  }): void {
    const g = this.buildingGfx;
    // Sticky wood floor + stained walls
    this.drawIsoFloorWash(g, bounds, 0x2a1c18, 0x241814, 0.6, "wood_floor");
    this.drawInteriorWallStrip(g, bounds, "taps", 0x3a2a24);

    // Counter and bottle shelving follow the room's isometric axes.
    const counterX = bounds.x0 + 1.2, counterY = bounds.y0 + 1.3;
    const counterW = bounds.x1 - bounds.x0 - 1.5;
    isoDetailBox(g, counterX, counterY, counterW, .65, 0, 22, 0x573522);
    isoDetailBox(g, counterX - .08, counterY - .06, counterW + .16, .82, 22, 4, 0x95734c);
    isoDetailBox(g, bounds.x0 + .8, bounds.y0 + .18, counterW, .25, 31, 3, 0x69503b);
    // Recessed walnut panels, brass kick rail, ring stains and cut-glass tumblers.
    const bar = (t: number, z: number, depth = .66) => {
      const p = worldToScreen(counterX + t*counterW, counterY + depth);
      return { x:p.sx, y:p.sy-z };
    };
    for (let i=0; i<8; i++) {
      const l = i/8 + .008, r = (i+1)/8 - .008;
      const a = bar(l,19), b = bar(r,19);
      g.poly([a.x,a.y,b.x,b.y,b.x,b.y+15,a.x,a.y+15]).fill(0x331e1c).stroke({color:0x90603b,width:.8});
      g.moveTo(a.x+1,a.y+2).lineTo(b.x-1,b.y+1).stroke({color:0x191015,width:2});
    }
    for (const z of [6,23,26]) {
      const a = bar(0,z,.76), b = bar(1,z,.76);
      g.moveTo(a.x,a.y).lineTo(b.x,b.y).stroke({color:0x311b17,width:3});
      g.moveTo(a.x,a.y-1).lineTo(b.x,b.y-1).stroke({color:0xecaa58,width:1});
    }
    for (const t of [.22,.52,.56,.88]) {
      const {x,y} = bar(t,26,.34);
      g.ellipse(x+2,y+1,5,2).fill({color:0x301616,alpha:.53});
      g.rect(x-3,y-7,6,7).fill({color:0xffe6ab,alpha:.7});
      g.rect(x-2,y-4,4,3).fill(0xaf4817);
      g.ellipse(x,y-7,3,1.4).stroke({color:0xfff0c1,width:.8});
    }
    const colors = [0x477457,0x9c6738,0x657d80,0x6e3446,0xad8549];
    for (let i = 0; i < 12; i++) {
      const p = worldToScreen(bounds.x0 + 1 + i * (counterW-.3)/12, bounds.y0 + .32);
      g.roundRect(p.sx-2,p.sy-47,4,12,1).fill(colors[i%colors.length]!);
      g.rect(p.sx-1,p.sy-50,2,4).fill(colors[i%colors.length]!);
      g.rect(p.sx-1.5,p.sy-42,3,3).fill({color:0xe2c79c,alpha:.65});
      g.moveTo(p.sx-1,p.sy-46).lineTo(p.sx-1,p.sy-43).stroke({color:0xffffff,width:.7,alpha:.4});
    }

    // Bar stools (fewer, better)
    for (let i = 0; i < 4; i++) {
      const t = 0.2 + i * 0.2;
      const p = worldToScreen(
        bounds.x0 + 1.5 + t * (bounds.x1 - bounds.x0 - 2),
        bounds.y0 + 2.5,
      );
      g.ellipse(p.sx, p.sy + 3, 7, 3);
      g.fill({ color: 0x000000, alpha: 0.35 });
      g.rect(p.sx - 1.5, p.sy - 4, 3, 8);
      g.fill({ color: 0x2a2018 });
      g.ellipse(p.sx, p.sy - 5, 7, 3.5);
      g.fill({ color: 0x4a3020 });
      g.ellipse(p.sx, p.sy - 5, 7, 3.5);
      g.stroke({ color: 0x1a1008, width: 1, alpha: 0.5 });
    }

    // Leather banquette against the left wall.
    const bx = bounds.x0 + .42, by = bounds.y1 - 2.7;
    isoDetailBox(g,bx,by,.66,1.72,0,8,0x452125);
    isoDetailBox(g,bx,by,.14,1.72,8,14,0x59252a);
    for (let k=0; k<4; k++) isoDetailBox(g,bx+.14,by+k*.43,.58,.41,8,3,0x883537);

    // Pendant lamps reflect off the bar top. The actor layer stays in front.
    for (const t of [.16,.5,.84]) {
      const {x,y} = bar(t,72,.34);
      for (const r of [26,19,12]) {
        g.ellipse(x,y+46,r,r*.48).fill({color:0xffb235,alpha:.12});
        g.circle(x,y,r).fill({color:0xff9738,alpha:.08});
      }
      g.poly([x-6,y,x+6,y,x+19,y+46,x-19,y+46]).fill({color:0xffbb57,alpha:.09});
      g.rect(x-1,y-24,2,19).fill(0x221717);
      g.poly([x-10,y,x-4,y-6,x+4,y-6,x+10,y]).fill(0x3d2c23).stroke({color:0xd28849,width:.9});
      g.ellipse(x,y,10,2.5).fill(0xffad41);
      g.ellipse(x,y,7,1.7).fill(0xfff0bc);
    }

    // Floor sticky stains / peanut shells vibe
    for (const spot of [
      { x: bounds.x0 + 3, y: bounds.y0 + 3 },
      { x: bounds.x1 - 2, y: bounds.y0 + 4 },
      { x: bounds.x0 + 5, y: bounds.y1 - 1.5 },
    ]) {
      const p = worldToScreen(spot.x, spot.y);
      g.ellipse(p.sx, p.sy + 4, 8, 3);
      g.fill({ color: 0x1a1008, alpha: 0.25 });
    }

    // Jukebox corner
    const juke = worldToScreen(bounds.x1 - .25, bounds.y0 + 1.1);
    g.ellipse(juke.sx, juke.sy + 3, 8, 3.5);
    g.fill({ color: 0x000000, alpha: 0.3 });
    g.roundRect(juke.sx-9,juke.sy-26,18,28,7).fill(0x30191b).stroke({color:0xb16d3a,width:1.6});
    g.circle(juke.sx,juke.sy-17,6).fill(0xff9f47).stroke({color:0xff5752,width:1.6});
    for (const dx of [-6,-3,0,3,6]) {
      g.rect(juke.sx+dx-1,juke.sy-9,1.4,8).fill(0xbc8257);
    }
  }

  private drawGymInteriorDecor(bounds: {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  }): void {
    const g = this.buildingGfx;
    // Rubber mat floor
    this.drawIsoFloorWash(g, bounds, 0x21181a, 0x161410, .38, "wood_floor");
    this.drawInteriorWallStrip(g, bounds, "stone", 0x262535);
    // Center mat square
    const mx0 = bounds.x0 + 2;
    const mx1 = bounds.x1 - 2;
    const my0 = bounds.y0 + 1;
    const my1 = bounds.y1 - 1;
    for (let y = my0; y <= my1; y++) {
      for (let x = mx0; x <= mx1; x++) {
        const { sx, sy } = worldToScreen(x, y);
        const hw = TILE_W / 2;
        g.poly([sx, sy, sx + hw, sy + TILE_H / 2, sx, sy + TILE_H, sx - hw, sy + TILE_H / 2]);
        g.fill({ color: (x + y) % 2 === 0 ? 0x372a27 : 0x241c1d, alpha: 0.81 });
      }
    }
    // Steel dumbbell stands, seen down the long side of the room.
    for (let x = bounds.x0+1; x < bounds.x1-1; x+=2) {
      const y = bounds.y0+.6;
      for (const dx of [0,.91]) isoDetailBox(g,x+dx,y,.09,.32,0,19,0x494249);
      for (const z of [6,16]) {
        isoDetailBox(g,x,y,1,.32,z,2,0x696367);
        for (const dx of [.16,.5,.84]) {
          const p = worldToScreen(x+dx,y+.16);
          g.moveTo(p.sx-4,p.sy-z-1).lineTo(p.sx+4,p.sy-z-5).stroke({color:0xddba97,width:2});
          for (const k of [-1,1]) {
            g.ellipse(p.sx+4*k,p.sy-z-3-2*k,2,3.6).fill(0x191820).stroke({color:0x776b66,width:.7});
          }
        }
      }
    }
    // Stitched heavy bag suspended from a wall bracket.
    const {sx,sy} = worldToScreen(bounds.x1-.5,bounds.y0+1.5);
    g.ellipse(sx,sy,13,6).fill({color:0x0e0b11,alpha:.5});
    g.moveTo(sx+44,sy-75).lineTo(sx,sy-53).lineTo(sx,sy-46).stroke({color:0x17151a,width:3});
    for (const dx of [-6,6]) g.moveTo(sx,sy-47).lineTo(sx+dx,sy-38).stroke({color:0xc8b097,width:1.3});
    g.roundRect(sx-8,sy-39,16,34,6).fill(0x7e2521).stroke({color:0x170f14,width:1.5});
    g.rect(sx-5,sy-35,3,26).fill({color:0xf79051,alpha:.38});
    for (const z of [12,34]) g.rect(sx-8,sy-z,16,3).fill(0x26171b);
    g.rect(sx-4,sy-28,8,5).fill(0xe5ba7c);
    // IRON TEMPLE floor decal
    const center = worldToScreen((bounds.x0 + bounds.x1) / 2, (bounds.y0 + bounds.y1) / 2);
    g.ellipse(center.sx, center.sy + 4, 22, 10);
    g.stroke({ color: 0xffc040, width: 2, alpha: 0.35 });
    g.ellipse(center.sx, center.sy + 4, 14, 6);
    g.stroke({ color: 0xffc040, width: 1.2, alpha: 0.25 });
  }

  private drawHospitalInteriorDecor(bounds: {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  }): void {
    const g = this.buildingGfx;
    this.drawIsoFloorWash(g, bounds, 0x2a3038, 0x242c34, .32, "sidewalk");
    this.drawInteriorWallStrip(g, bounds, "clinic", 0x282630);
    // Exam beds
    for (const spot of [
      { x: bounds.x0 + 2, y: bounds.y0 + 2 },
      { x: bounds.x1 - 2, y: bounds.y0 + 2 },
    ]) {
      const {x,y} = spot;
      const p = worldToScreen(x,y);
      g.ellipse(p.sx+2,p.sy+9,29,12).fill({color:0x080c14,alpha:.35});
      for (const dx of [-.33,.33]) {
        for (const dy of [-.5,.51]) isoDetailBox(g,x+dx,y+dy,.07,.07,0,10,0x857e70);
      }
      isoDetailBox(g,x-.4,y-.6,.8,1.22,10,3,0x52585a);
      isoDetailBox(g,x-.39,y-.59,.78,1.2,13,4,0xc8c2ae);
      isoDetailBox(g,x-.28,y-.55,.56,.28,17,3,0xe6e1cf);
      isoDetailBox(g,x-.41,y-.07,.82,.67,17,2,0x627775);
      // Drip stand and hooked saline pouch.
      const pole = worldToScreen(x+.55,y-.4);
      g.moveTo(pole.sx,pole.sy).lineTo(pole.sx,pole.sy-43).lineTo(pole.sx-7,pole.sy-43)
        .lineTo(pole.sx-7,pole.sy-39).stroke({color:0xbdb8ac,width:1.4});
      g.roundRect(pole.sx-10,pole.sy-39,6,10,2).fill(0xb3d6d0);
      g.rect(pole.sx-10,pole.sy-36,6,3).fill(0x5e7476);
    }
    // Red cross
    const mid = worldToScreen((bounds.x0 + bounds.x1) / 2, bounds.y0 + 0.5);
    g.rect(mid.sx - 2, mid.sy - 36, 4, 14);
    g.fill({ color: 0xff4040, alpha: 0.7 });
    g.rect(mid.sx - 6, mid.sy - 32, 12, 4);
    g.fill({ color: 0xff4040, alpha: 0.7 });
  }

  private drawShopInteriorDecor(
    bounds: {
      x0: number;
      y0: number;
      x1: number;
      y1: number;
    },
    liquor = false,
  ): void {
    const g = this.buildingGfx;
    this.drawIsoFloorWash(
      g,
      bounds,
      liquor ? 0x2a1824 : 0x282430,
      liquor ? 0x221018 : 0x221e2a,
      .43,
      "wood_floor",
    );
    this.drawInteriorWallStrip(g, bounds, liquor ? "taps" : "shop", 0x282630);
    // Cabinets share the same wall plane and doubled brass edges as the bar.
    const y = bounds.y0+.42;
    for (let x = bounds.x0+.55; x < bounds.x1-.5; x+=1.25) {
      isoDetailBox(g,x,y,1.2,.45,0,13,0x4a3026);
      for (const dx of [0,1.12]) isoDetailBox(g,x+dx,y,.08,.45,13,24,0x30232a);
      for (const z of [13,24,35]) {
        isoDetailBox(g,x,y,1.2,.45,z,2,0x936134);
        if (z===35) continue;
        for (let i=0;i<4;i++) {
          const dx = x+.16+i*.24;
          const color = [0x7b8462,0x994e32,0xb18543,0x594e53][(i+z)%4];
          if (liquor) {
            const p = worldToScreen(dx,y+.3);
            g.roundRect(p.sx-2,p.sy-z-8,4,7,1).fill(color);
            g.rect(p.sx-1,p.sy-z-10,2,3).fill(color);
            g.rect(p.sx-2,p.sy-z-6,4,3).fill(0xf6d694);
          } else isoDetailBox(g,dx,y+.07,.21,.28,z+2,4+(i*3+z)%5,color);
        }
      }
    }
    const x = (bounds.x0+bounds.x1)/2-1.25;
    isoDetailBox(g,x,y+1.6,2.5,.67,0,17,0x523329);
    isoDetailBox(g,x-.04,y+1.56,2.58,.75,17,3,0xb58a56);
    // Cash register, glass-topped display and a warm strip beneath the lip.
    isoDetailBox(g,x+.13,y+1.75,.43,.4,20,7,0x363138);
    isoDetailBox(g,x+.19,y+1.76,.32,.14,27,5,0x91806a);
    isoDetailBox(g,x+.83,y+1.69,1.43,.51,20,4,0x606263);
    for (let i=0;i<4;i++) isoDetailBox(g,x+.96+i*.31,y+1.78,.18,.25,24,1,i%2 ? 0x2c2529 : 0xddaf6b);
    const p = worldToScreen(x,y+2.29);
    g.moveTo(p.sx,p.sy-15).lineTo(p.sx+80,p.sy+25).stroke({color:0xffc964,width:1.5});
  }

  /** Crash Pad — lived-in one-room apartment, not a void box. */
  private drawSafehouseInteriorDecor(bounds: {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  }): void {
    const g = this.buildingGfx;
    const pulse = 0.5 + Math.sin(this.time * 1.8) * 0.1;

    // Wood floor + plaster walls
    this.drawIsoFloorWash(g, bounds, 0x3a3028, 0x322820, 0.6, "wood_floor");
    this.drawInteriorWallStrip(g, bounds, "plaster_wall", 0x4a4840);

    // Window with blinds (back wall)
    const win = worldToScreen((bounds.x0 + bounds.x1) / 2, bounds.y0 + 0.3);
    g.roundRect(win.sx - 16, win.sy - 40, 32, 18, 1);
    g.fill({ color: 0x1a2838, alpha: 0.9 });
    g.roundRect(win.sx - 14, win.sy - 38, 28, 14, 1);
    g.fill({ color: 0x3a5068, alpha: 0.55 });
    for (let i = 0; i < 5; i++) {
      g.rect(win.sx - 14, win.sy - 37 + i * 3, 28, 1.2);
      g.fill({ color: 0x2a2a28, alpha: 0.45 });
    }
    // Soft daylight leak
    g.ellipse(win.sx, win.sy - 20, 20, 8);
    g.fill({ color: 0xffe8c0, alpha: 0.06 });

    // Bed with frame, pillow, blanket
    const bed = worldToScreen(bounds.x0 + 2.2, bounds.y0 + 2.2);
    g.ellipse(bed.sx, bed.sy + 6, 18, 8);
    g.fill({ color: 0x000000, alpha: 0.3 });
    g.roundRect(bed.sx - 18, bed.sy - 6, 36, 16, 2);
    g.fill({ color: 0x3a2a22, alpha: 0.95 }); // frame
    g.roundRect(bed.sx - 16, bed.sy - 4, 32, 12, 2);
    g.fill({ color: 0x4a5a68, alpha: 0.9 }); // sheet
    g.roundRect(bed.sx - 16, bed.sy - 2, 14, 8, 2);
    g.fill({ color: 0x5a3848, alpha: 0.75 }); // blanket
    g.roundRect(bed.sx - 15, bed.sy - 8, 10, 5, 2);
    g.fill({ color: 0xd8d0c8, alpha: 0.85 }); // pillow

    // Couch / futon
    const couch = worldToScreen(bounds.x1 - 2.2, bounds.y0 + 2.0);
    g.ellipse(couch.sx, couch.sy + 4, 14, 6);
    g.fill({ color: 0x000000, alpha: 0.25 });
    g.roundRect(couch.sx - 16, couch.sy - 6, 32, 12, 3);
    g.fill({ color: 0x3a4048, alpha: 0.9 });
    g.roundRect(couch.sx - 16, couch.sy - 10, 6, 10, 2);
    g.fill({ color: 0x2a3038, alpha: 0.85 });
    g.roundRect(couch.sx + 10, couch.sy - 10, 6, 10, 2);
    g.fill({ color: 0x2a3038, alpha: 0.85 });

    // Coffee table + pizza box + ashtray
    const tab = worldToScreen(bounds.x1 - 2.0, bounds.y0 + 3.2);
    g.ellipse(tab.sx, tab.sy + 2, 11, 4.5);
    g.fill({ color: 0x3a2a20 });
    g.roundRect(tab.sx - 5, tab.sy - 4, 8, 5, 1);
    g.fill({ color: 0xc0a060, alpha: 0.7 }); // pizza box
    g.circle(tab.sx + 5, tab.sy - 2, 2.5);
    g.fill({ color: 0x2a2a28, alpha: 0.8 });

    // Floor lamp
    const lamp = worldToScreen(bounds.x0 + 1.3, bounds.y0 + 3.5);
    g.rect(lamp.sx - 1, lamp.sy - 22, 2, 22);
    g.fill({ color: 0x3a3a40 });
    g.ellipse(lamp.sx, lamp.sy - 24, 8, 4);
    g.fill({ color: 0xffe0a0, alpha: 0.55 * pulse });
    g.circle(lamp.sx, lamp.sy - 24, 14);
    g.fill({ color: 0xffc060, alpha: 0.07 * pulse });

    // Mini fridge
    const frig = worldToScreen(bounds.x0 + 1.5, bounds.y0 + 1.2);
    g.roundRect(frig.sx - 7, frig.sy - 16, 14, 18, 1);
    g.fill({ color: 0x3a4850, alpha: 0.9 });
    g.rect(frig.sx + 3, frig.sy - 10, 2, 5);
    g.fill({ color: 0x1a1a20 });
    g.rect(frig.sx - 5, frig.sy - 14, 10, 2);
    g.fill({ color: 0x60a0c0, alpha: 0.25 });

    // TV on milk crate
    const tv = worldToScreen(bounds.x1 - 1.5, bounds.y0 + 1.3);
    g.rect(tv.sx - 6, tv.sy - 4, 12, 6);
    g.fill({ color: 0x4a3828 });
    g.roundRect(tv.sx - 10, tv.sy - 16, 20, 12, 1);
    g.fill({ color: 0x1a1a22 });
    g.rect(tv.sx - 8, tv.sy - 14, 16, 8);
    g.fill({ color: 0x204060, alpha: 0.5 });

    // Stash crate with green safe glow
    const st = worldToScreen((bounds.x0 + bounds.x1) / 2, bounds.y1 - 0.8);
    g.ellipse(st.sx, st.sy + 3, 12, 5);
    g.fill({ color: 0x000000, alpha: 0.3 });
    g.roundRect(st.sx - 12, st.sy - 8, 24, 14, 2);
    g.fill({ color: 0x3a3428, alpha: 0.95 });
    g.roundRect(st.sx - 12, st.sy - 8, 24, 14, 2);
    g.stroke({ color: 0x40ff80, width: 1.5, alpha: 0.35 + pulse * 0.2 });
    g.ellipse(st.sx, st.sy + 2, 14, 6);
    g.fill({ color: 0x40ff80, alpha: 0.08 + pulse * 0.04 });

    // Poster on wall
    const post = worldToScreen(bounds.x0 + 0.8, bounds.y0 + 0.5);
    g.rect(post.sx - 6, post.sy - 36, 12, 16);
    g.fill({ color: 0x6a2030, alpha: 0.7 });
    g.rect(post.sx - 5, post.sy - 35, 10, 4);
    g.fill({ color: 0xff4060, alpha: 0.4 });
  }

  private drawWarehouseInteriorDecor(
    bounds: { x0: number; y0: number; x1: number; y1: number },
    kind: string,
  ): void {
    const g = this.buildingGfx;
    const cold = kind === "coldstore";
    const garage = kind === "garage";
    this.drawIsoFloorWash(
      g,
      bounds,
      cold ? 0x1a2830 : garage ? 0x2a2a28 : 0x2a2a24,
      cold ? 0x162028 : garage ? 0x221e1a : 0x24241e,
      0.5,
    );
    this.drawInteriorWallStrip(g, bounds, "freight", 0x282630);
    if (garage) {
      // Oil stains
      for (const spot of [
        { x: bounds.x0 + 2.2, y: bounds.y0 + 2.4 },
        { x: bounds.x1 - 2.4, y: bounds.y1 - 1.6 },
      ]) {
        const p = worldToScreen(spot.x, spot.y);
        g.ellipse(p.sx, p.sy + 4, 16, 7);
        g.fill({ color: 0x0a0a08, alpha: 0.45 });
      }
      // Car lift + chassis
      const lift = worldToScreen((bounds.x0 + bounds.x1) / 2, bounds.y0 + 2.2);
      g.rect(lift.sx - 18, lift.sy - 6, 36, 8);
      g.fill({ color: 0x3a3a40, alpha: 0.9 });
      g.roundRect(lift.sx - 16, lift.sy - 18, 32, 12, 2);
      g.fill({ color: 0x4a2020, alpha: 0.85 });
      g.rect(lift.sx - 20, lift.sy - 4, 6, 14);
      g.rect(lift.sx + 14, lift.sy - 4, 6, 14);
      g.fill({ color: 0x2a2a30, alpha: 0.9 });
      // Tire stacks
      for (const tx of [bounds.x0 + 1.4, bounds.x1 - 1.4]) {
        const p = worldToScreen(tx, bounds.y0 + 1.2);
        for (let i = 0; i < 3; i++) {
          g.ellipse(p.sx, p.sy - 4 - i * 6, 8, 3.5);
          g.fill({ color: 0x1a1a1c, alpha: 0.9 });
          g.ellipse(p.sx, p.sy - 4 - i * 6, 3, 1.4);
          g.fill({ color: 0x6a6a70, alpha: 0.5 });
        }
      }
      // Tool chest
      const chest = worldToScreen(bounds.x1 - 2, bounds.y1 - 1.2);
      g.roundRect(chest.sx - 10, chest.sy - 14, 20, 16, 1);
      g.fill({ color: 0xc04020, alpha: 0.8 });
      g.rect(chest.sx - 8, chest.sy - 8, 16, 1);
      g.fill({ color: 0x1a1010, alpha: 0.4 });
      return;
    }
    if (cold) {
      // Frost haze along the back wall
      for (let x = bounds.x0; x <= bounds.x1; x++) {
        const p = worldToScreen(x + 0.5, bounds.y0);
        g.rect(p.sx - 10, p.sy - 36, 20, 10);
        g.fill({ color: 0xa0e8ff, alpha: 0.08 });
      }
      // Meat hooks
      for (let i = 0; i < 3; i++) {
        const p = worldToScreen(bounds.x0 + 2 + i * 2.2, bounds.y0 + 1.1);
        g.rect(p.sx - 1, p.sy - 34, 2, 16);
        g.fill({ color: 0x6a8090, alpha: 0.85 });
        g.ellipse(p.sx, p.sy - 16, 5, 8);
        g.fill({ color: 0x8a3040, alpha: 0.7 });
      }
      // Ice lockers
      for (let i = 0; i < 3; i++) {
        const p = worldToScreen(bounds.x0 + 1.6 + i * 2.4, bounds.y1 - 1.3);
        g.roundRect(p.sx - 9, p.sy - 16, 18, 18, 1);
        g.fill({ color: 0x3a6070, alpha: 0.88 });
        g.rect(p.sx - 6, p.sy - 8, 12, 6);
        g.fill({ color: 0x80d8ff, alpha: 0.18 });
      }
      return;
    }
    // Warehouse — pallets, forklift silhouette, shipping stencil
    for (const px of [bounds.x0 + 2, bounds.x1 - 2]) {
      for (const py of [bounds.y0 + 1, bounds.y1 - 1]) {
        const p = worldToScreen(px, py);
        g.rect(p.sx - 4, p.sy - 28, 8, 28);
        g.fill({ color: 0x4a4838, alpha: 0.85 });
      }
    }
    for (let i = 0; i < 6; i++) {
      const p = worldToScreen(bounds.x0 + 1.4 + (i % 3) * 2.1, bounds.y0 + 1.4 + Math.floor(i / 3) * 1.6);
      g.roundRect(p.sx - 9, p.sy - 8, 18, 12, 1);
      g.fill({ color: i % 2 ? 0x6a5030 : 0x8a6a30, alpha: 0.85 });
      g.rect(p.sx - 7, p.sy - 4, 14, 2);
      g.fill({ color: 0x000000, alpha: 0.25 });
    }
    const fork = worldToScreen(bounds.x1 - 1.6, bounds.y1 - 1.4);
    g.roundRect(fork.sx - 8, fork.sy - 14, 14, 12, 1);
    g.fill({ color: 0xc9a227, alpha: 0.55 });
    g.rect(fork.sx + 4, fork.sy - 6, 12, 2);
    g.fill({ color: 0x8a8a80, alpha: 0.7 });
  }

  private drawChurchInteriorDecor(bounds: {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  }): void {
    const g = this.buildingGfx;
    this.drawIsoFloorWash(g, bounds, 0x2a2420, 0x241e1a, 0.5);
    this.drawInteriorWallStrip(g, bounds, "freight", 0x262535);
    // Aisle runner
    for (let y = bounds.y0 + 1; y <= bounds.y1 - 1; y++) {
      const p = worldToScreen((bounds.x0 + bounds.x1) / 2, y);
      const hw = TILE_W / 3;
      g.poly([
        p.sx,
        p.sy,
        p.sx + hw,
        p.sy + TILE_H / 2,
        p.sx,
        p.sy + TILE_H,
        p.sx - hw,
        p.sy + TILE_H / 2,
      ]);
      g.fill({ color: 0x5a1820, alpha: 0.4 });
    }
    // Altar
    const a = worldToScreen((bounds.x0 + bounds.x1) / 2, bounds.y0 + 1);
    g.roundRect(a.sx - 14, a.sy - 8, 28, 12, 2);
    g.fill({ color: 0x3a3020 });
    g.rect(a.sx - 2, a.sy - 22, 4, 14);
    g.fill({ color: 0xc9a227, alpha: 0.7 });
    g.rect(a.sx - 6, a.sy - 18, 12, 3);
    g.fill({ color: 0xc9a227, alpha: 0.7 });
  }

  private drawGenericInteriorDecor(bounds: {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  }): void {
    const g = this.buildingGfx;
    this.drawIsoFloorWash(g, bounds, 0x2a2830, 0x242028, 0.4);
    this.drawInteriorWallStrip(g, bounds, "tenement", 0x262535);
    // Soft wall wash
    for (let x = bounds.x0; x <= bounds.x1; x++) {
      const p = worldToScreen(x + 0.5, bounds.y0);
      g.rect(p.sx - 10, p.sy - 30, 20, 8);
      g.fill({ color: 0xffc080, alpha: 0.04 });
    }
  }

  /** Exclusive velvet VIP lounge for The Titty Twister. */
  private drawZoneDivider(g: Graphics): void {
    const y = SAFE_Y_MAX;
    // Iso diagonal: constant world-y → screen runs down-right (not screen-vertical)
    for (let x = 0; x < QUAY_X; x += 2) {
      const a = worldToScreen(x, y);
      const b = worldToScreen(x + 2, y);
      g.moveTo(a.sx, a.sy);
      g.lineTo(b.sx, b.sy);
    }
    g.stroke({ color: 0xff3030, width: 3, alpha: 0.55 });
    // Second dashed rail slightly south (war side)
    for (let x = 1; x < QUAY_X; x += 2) {
      const a = worldToScreen(x, y + 0.35);
      const b = worldToScreen(x + 2, y + 0.35);
      g.moveTo(a.sx, a.sy);
      g.lineTo(b.sx, b.sy);
    }
    g.stroke({ color: 0xff6060, width: 1.5, alpha: 0.35 });

    // Jersey barriers along the iso line (oriented with the diagonal, not upright poles)
    for (let x = 3; x < QUAY_X; x += 5) {
      const p0 = worldToScreen(x, y);
      const p1 = worldToScreen(x + 1.2, y);
      const mx = (p0.sx + p1.sx) / 2;
      const my = (p0.sy + p1.sy) / 2;
      // Iso diamond barrier sitting ON the line
      g.poly([
        mx,
        my - 5,
        mx + 10,
        my,
        mx,
        my + 5,
        mx - 10,
        my,
      ]);
      g.fill({ color: 0x5a4030, alpha: 0.85 });
      g.poly([
        mx,
        my - 5,
        mx + 10,
        my,
        mx,
        my + 5,
        mx - 10,
        my,
      ]);
      g.stroke({ color: 0xff4040, width: 1.2, alpha: 0.55 });
      // Stripe
      g.moveTo(mx - 5, my - 1);
      g.lineTo(mx + 5, my + 1);
      g.stroke({ color: 0xffc040, width: 1.5, alpha: 0.7 });
    }

    for (const midX of [28, 55, 82, 108, 135]) {
      // Labels sit just north (safe) / south (war) of the iso line
      const safePos = worldToScreen(midX, SAFE_Y_MAX - 1.2);
      const warPos = worldToScreen(midX, SAFE_Y_MAX + 1.4);
      const safe = new Text({
        text: midX >= 110 ? "▲ SUNSET MILE" : "▲ SAFE STREETS",
        style: { fontSize: 11, fill: 0x60c080, fontWeight: "700" },
      });
      safe.x = safePos.sx - safe.width / 2;
      safe.y = safePos.sy - 8;
      this.overlayLayer.addChild(safe);
      this.buildingLabelPool.push(safe);
      const war = new Text({
        text: "▼ WARZONE",
        style: { fontSize: 11, fill: 0xff6060, fontWeight: "700" },
      });
      war.x = warPos.sx - war.width / 2;
      war.y = warPos.sy - 4;
      this.overlayLayer.addChild(war);
      this.buildingLabelPool.push(war);
    }
  }

  private updateBuildingCutaway(snap: WorldSnapshot, dt: number): void {
    const leader = this.leaderWorldPos();
    this.fadedBuildings.clear();
    for (const b of snap.buildings) {
      const visual = this.buildingVisuals.get(b.id);
      if (!visual || !leader) continue;
      if (b.ex0 != null && b.ey0 != null && b.ex1 != null && b.ey1 != null) {
        const hw = this.app.screen.width / (2 * this.zoom) + 160;
        const hh = this.app.screen.height / (2 * this.zoom) + 160;
        visual.visible = (b.ex0-b.ey1-1)*TILE_W/2 < this.focusX+hw &&
          (b.ex1+1-b.ey0)*TILE_W/2 > this.focusX-hw &&
          (b.ex0+b.ey0)*TILE_H/2 - buildingHeight(b) < this.focusY+hh &&
          (b.ex1+b.ey1+2)*TILE_H/2 > this.focusY-hh;
        if (!visual.visible) continue;
      }
      const farDoor = (b.ey0 != null && b.doorY <= b.ey0) || (b.ex0 != null && b.doorX <= b.ex0);
      const nearDoor = farDoor && Math.hypot(leader.x - b.doorX, leader.y - b.doorY) < 6;
      const behind = this.projectedBuildingContains(b, leader.x, leader.y);
      const fade = nearDoor || behind;
      if (fade) this.fadedBuildings.add(b.id);
      const target = fade ? 0.28 : 1;
      visual.alpha += (target - visual.alpha) * Math.min(1, dt * 8);
    }
  }

  private projectedBuildingContains(b: BuildingPublic, x: number, y: number): boolean {
    if (b.ex0 == null || b.ey0 == null || b.ex1 == null || b.ey1 == null) return false;
    if (x >= b.ex1 + 1 || y >= b.ey1 + 1) return false;
    const h = buildingHeight(b);
    const a = worldToScreen(b.ex0, b.ey0), e = worldToScreen(b.ex1 + 1, b.ey0);
    const s = worldToScreen(b.ex1 + 1, b.ey1 + 1), w = worldToScreen(b.ex0, b.ey1 + 1);
    const hull = [{sx:a.sx,sy:a.sy-h},{sx:e.sx,sy:e.sy-h},e,s,w,{sx:w.sx,sy:w.sy-h}];
    const p = worldToScreen(x, y); p.sy -= 22;
    let inside = false;
    for (let i = 0, j = hull.length - 1; i < hull.length; j = i++) {
      const u = hull[i]!, v = hull[j]!;
      if ((u.sy > p.sy) !== (v.sy > p.sy) && p.sx < (v.sx-u.sx)*(p.sy-u.sy)/(v.sy-u.sy)+u.sx) inside = !inside;
    }
    return inside;
  }

  private drawProps(props: PropPublic[]): void {
    const g = this.propGfx;
    g.clear();
    const used = new Set<string>();

    // Sort for painter's algorithm
    const sorted = [...props].sort((a, b) => a.x + a.y - (b.x + b.y));

    for (const p of sorted) {
      const { sx, sy } = worldToScreen(p.x, p.y);
      const war = warFactor(p.y);
      if (p.readyIn && (p.kind === "car" || p.kind === "motorcycle")) continue;
      used.add(p.id);

      // Shadow under everything
      g.ellipse(sx, sy + 6, 12, 4);
      g.fill({ color: 0x000000, alpha: 0.4 });

      // Prefer painted prop sprites when available
      if (p.readyIn && (p.kind === "crate" || p.kind === "neon")) {
        const old = this.propSprites.get(p.id);
        if (old) old.visible = false;
        if (p.kind === "neon") {
          g.roundRect(sx-16,sy-24,32,14,2).fill(0x11111c).stroke({color:0x68576a,width:1.5});
          g.moveTo(sx+3,sy-24).lineTo(sx-4,sy-17).lineTo(sx,sy-16).lineTo(sx-6,sy-10)
            .stroke({color:0x8c7797,width:1});
        }
        for (let i=0; i<8; i++) {
          const x=sx+Math.sin(i*5)*16, y=sy+Math.cos(i*8)*6;
          g.moveTo(x,y).lineTo(x+Math.cos(i)*10,y-3).stroke({
            color:p.kind==="neon" ? 0xc689ca : i%2 ? 0x9b6138 : 0x613827, width:p.kind==="neon" ? 1.4 : 4,
          });
        }
        continue;
      }
      const modelTex = modelPropTexture(p.kind, p.x % 2 < 1 ? 4 : 6, p.id);
      const modelStyle = modelTex ? modelPropStyle(p.kind, p.id) : null;
      const tex = modelTex ?? propTexture(p.kind);
      if (tex) {
        let spr = this.propSprites.get(p.id);
        if (!spr) {
          spr = new Sprite(tex);
          spr.anchor.set(0.5, 0.9);
          this.propSprites.set(p.id, spr);
          this.propSpriteLayer.addChild(spr);
        }
        if (spr.texture !== tex) spr.texture = tex;
        spr.anchor.set(0.5, modelStyle?.anchorY ?? 0.9);
        const scale = (modelStyle?.displayHeight ?? PROP_SPRITE_H) / Math.max(1, tex.height);
        spr.scale.set(scale);
        spr.x = sx;
        spr.y = sy + 4;
        spr.rotation = !p.readyIn ? 0 : p.kind === "cone" ? 1.48 : p.kind === "mailbox" ? -.32 : 0;
        spr.visible = true;
        spr.alpha = p.readyIn ? .68 : 1;
        // War-zone cars get a slight red tint; all props pick up day/district wash
        const baseTint = p.kind === "car" && war > 0.35 ? 0xffc0c0 : 0xffffff;
        spr.tint = mulTint(baseTint, this.look.entityTint);
        continue;
      }

      // Procedural fallback / kinds without sprites
      if (p.kind === "dumpster") {
        g.roundRect(sx - 16, sy - 14, 32, 20, 2);
        g.fill({ color: lerpColor(0x2a6a3a, 0x2a3020, war) });
        g.roundRect(sx - 16, sy - 14, 32, 20, 2);
        g.stroke({ color: 0x0a0a10, width: 1.5, alpha: 0.7 });
        g.rect(sx - 14, sy - 16, 28, 5);
        g.fill({ color: 0x1a3a22, alpha: 0.9 });
        g.rect(sx - 12, sy - 10, 10, 3);
        g.fill({ color: 0x40a060, alpha: 0.35 });
        // Trash peaking out
        g.ellipse(sx + 4, sy - 12, 4, 3);
        g.fill({ color: 0x3a3a30, alpha: 0.7 });
      } else if (p.kind === "car") {
        const body = war > 0.3 ? 0x4a5568 : 0xf0c820;
        g.roundRect(sx - 18, sy - 12, 36, 18, 4);
        g.fill({ color: body });
        g.roundRect(sx - 18, sy - 12, 36, 18, 4);
        g.stroke({ color: 0x0a0810, width: 1.5, alpha: 0.75 });
        g.rect(sx - 8, sy - 14, 16, 7);
        g.fill({ color: war > 0.3 ? 0x1a1010 : 0x305878, alpha: 0.9 });
        if (war > 0.3) {
          g.circle(sx + 6, sy - 10, 4);
          g.fill({ color: 0xff6020, alpha: 0.55 });
        }
        g.circle(sx - 11, sy + 6, 4);
        g.fill({ color: 0x1a1a1a });
        g.circle(sx + 11, sy + 6, 4);
        g.fill({ color: 0x1a1a1a });
        // Headlights
        g.circle(sx + 16, sy - 2, 2);
        g.fill({ color: 0xfff0c0, alpha: 0.7 });
      } else if (p.kind === "motorcycle") {
        g.ellipse(sx, sy + 2, 14, 5);
        g.fill({ color: 0x1a1a22 });
        g.circle(sx - 8, sy + 2, 5);
        g.fill({ color: 0x2a2a30 });
        g.circle(sx + 8, sy + 2, 5);
        g.fill({ color: 0x2a2a30 });
        g.roundRect(sx - 10, sy - 8, 20, 8, 2);
        g.fill({ color: 0x3a3a48 });
        if (war > 0.25) {
          g.circle(sx + 6, sy - 10, 5);
          g.fill({ color: 0xff6020, alpha: 0.6 });
          g.circle(sx + 4, sy - 14, 3);
          g.fill({ color: 0xfff060, alpha: 0.4 });
        }
      } else if (p.kind === "phonebooth") {
        g.roundRect(sx - 8, sy - 28, 16, 30, 2);
        g.fill({ color: 0x1a2838 });
        g.roundRect(sx - 8, sy - 28, 16, 30, 2);
        g.stroke({ color: 0x40a0e0, width: 1.5, alpha: 0.7 });
        g.rect(sx - 5, sy - 24, 10, 14);
        g.fill({ color: 0x80c0e0, alpha: 0.25 });
        g.circle(sx, sy - 8, 8);
        g.fill({ color: 0x40c0ff, alpha: 0.1 });
      } else if (p.kind === "cone") {
        g.moveTo(sx, sy - 12);
        g.lineTo(sx + 6, sy + 2);
        g.lineTo(sx - 6, sy + 2);
        g.closePath();
        g.fill({ color: 0xff6020 });
        g.rect(sx - 4, sy - 5, 8, 2.5);
        g.fill({ color: 0xf0f0f0 });
      } else if (p.kind === "mailbox") {
        g.roundRect(sx - 7, sy - 16, 14, 16, 2);
        g.fill({ color: 0x2040a0 });
        g.rect(sx - 4, sy - 12, 8, 5);
        g.fill({ color: 0x0a1020, alpha: 0.6 });
      } else if (p.kind === "protection") {
        g.circle(sx, sy, 10);
        g.stroke({ color: 0xff40aa, width: 2.2, alpha: 0.6 });
        g.circle(sx, sy, 4);
        g.fill({ color: 0xff80cc, alpha: 0.55 });
        g.circle(sx, sy, 16);
        g.stroke({ color: 0xff40aa, width: 1, alpha: 0.15 });
      } else if (p.kind === "crate") {
        g.rect(sx - 10, sy - 12, 20, 18);
        g.fill({ color: 0x6a5030 });
        g.rect(sx - 10, sy - 12, 20, 18);
        g.stroke({ color: 0x0a0810, width: 1.2, alpha: 0.55 });
        g.moveTo(sx - 10, sy - 3);
        g.lineTo(sx + 10, sy - 3);
        g.stroke({ color: 0x3a2810, width: 1, alpha: 0.5 });
      } else if (p.kind === "neon") {
        const neon = war > 0.4 ? 0x804060 : 0xff40aa;
        const pulse = 0.75 + Math.sin(this.time * 4 + p.x) * 0.15;
        g.roundRect(sx - 16, sy - 24, 32, 14, 2);
        g.fill({ color: 0x0a0810, alpha: 0.9 });
        g.roundRect(sx - 14, sy - 22, 28, 10, 2);
        g.fill({ color: neon, alpha: pulse });
        g.circle(sx, sy - 17, 16);
        g.fill({ color: neon, alpha: 0.14 });
        // letter bars
        for (let i = 0; i < 3; i++) {
          g.rect(sx - 8 + i * 6, sy - 20, 3, 6);
          g.fill({ color: 0xffffff, alpha: 0.4 });
        }
      } else if (p.kind === "hydrant") {
        g.ellipse(sx, sy + 4, 6, 2.5);
        g.fill({ color: 0x000000, alpha: 0.3 });
        g.roundRect(sx - 5, sy - 14, 10, 16, 2);
        g.fill({ color: 0xe04030 });
        g.roundRect(sx - 5, sy - 14, 10, 16, 2);
        g.stroke({ color: 0x0a0810, width: 1.2, alpha: 0.6 });
        g.rect(sx - 8, sy - 8, 16, 4);
        g.fill({ color: 0xc03028 });
        g.circle(sx, sy - 16, 3);
        g.fill({ color: 0xff6050 });
        // Hint: shootable
        g.circle(sx, sy - 8, 14);
        g.stroke({ color: 0x60c0ff, width: 1, alpha: 0.12 + Math.sin(this.time * 3) * 0.06 });
      }
    }

    // Hide unused prop sprites
    for (const [id, spr] of this.propSprites) {
      if (!used.has(id)) spr.visible = false;
    }
  }

  private drawEntities(snap: WorldSnapshot): void {
    this.wetFooting.reset();
    this.contact.clear();
    if (!snap.you.insideBuildingId) {
      for (const p of snap.props) {
        const sprite = this.propSprites.get(p.id);
        const removed = p.readyIn && ["car","motorcycle","neon","crate"].includes(p.kind);
        if (sprite) sprite.visible = !removed && !this.storefronts.obscures(p.x, p.y) &&
          !this.unitOccludedByBuilding(p.x, p.y, snap);
      }
    }
    const g = this.entityGfx;
    g.clear();

    // Click move marker
    if (this.moveMarker) {
      this.moveMarker.life -= 1 / 60;
      if (this.moveMarker.life <= 0) this.moveMarker = null;
      else {
        const { sx, sy } = worldToScreen(this.moveMarker.x, this.moveMarker.y);
        const pulse = 0.55 + Math.sin(this.time * 8) * 0.25;
        g.moveTo(sx, sy - 8);
        g.lineTo(sx + 10, sy);
        g.lineTo(sx, sy + 8);
        g.lineTo(sx - 10, sy);
        g.closePath();
        g.stroke({ color: 0x80c0ff, width: 2, alpha: pulse });
        g.circle(sx, sy, 3);
        g.fill({ color: 0xa0d0ff, alpha: pulse });
      }
    }

    const used = new Set<string>();
    const { sx: camSx, sy: camSy } = worldToScreen(this.followX, this.followY);
    const cullR =
      (Math.max(this.app.screen.width, this.app.screen.height) / this.zoom) * 0.8;

    const sorted = snap.units
      .filter((u) => {
        const v = this.visuals.get(u.id) ?? u;
        const p = worldToScreen(v.x, v.y);
        if (u.posseId === snap.you.posseId) return true;
        return Math.hypot(p.sx - camSx, p.sy - camSy) < cullR;
      })
      .sort((a, b) => {
        const va = this.visuals.get(a.id) ?? a;
        const vb = this.visuals.get(b.id) ?? b;
        return va.x + va.y - (vb.x + vb.y);
      });

    this.rides.reset();
    for (const u of sorted) {
      if (this.riding.has(u.posseId)) {
        if (!u.ride) continue;
        const v = this.visuals.get(u.id);
        const x = v?.x ?? u.x, y = v?.y ?? u.y;
        const mine = u.posseId === this.localPosseId;
        const behind = this.storefronts.obscures(x,y) || this.unitOccludedByBuilding(x,y,snap);
        if (behind && !mine) continue;
        const {sx,sy} = worldToScreen(x,y);
        this.rides.draw(u.ride, sx, sy, v?.facing ?? u.facing, !!v?.moving, mine, behind, this.look, this.time);
        continue;
      }
      this.drawUnit(g, u, snap, used);
    }
    this.streetLabels.draw(g);

    for (const [id, lab] of this.labelPool) {
      if (!used.has(id) && !used.has(id + ":g") && id !== "hoverTip") {
        lab.visible = false;
      }
    }
    for (const [id, spr] of this.weaponSprites) {
      if (!used.has(id) || !this.unitSprites.get(id)?.visible) spr.visible = false;
    }
    // Hide unit sprites that weren't drawn this frame
    for (const [id, spr] of this.unitSprites) {
      if (!used.has(id)) spr.visible = false;
    }
  }

  private drawHoverOverlay(snap: WorldSnapshot): void {
    this.updateExitSign();
    const g = this.hoverGfx;
    g.clear();
    const tip = this.labelPool.get("hoverTip");
    if (tip) tip.visible = false;
    if (!this.hover || (snap.shootout && matchMedia("(pointer: coarse)").matches)) return;

    const pulse = 0.55 + Math.sin(this.time * 6) * 0.3;

    // A character already has a single label in drawUnit. Only scenery uses a tooltip.
    if (this.hover.kind === "unit") return;
    if (this.hover.kind === "building") {
      if (snap.you.insideBuildingId) return;
      const b = snap.buildings.find(x => x.id === this.hover!.id);
      if (!b) return;
      const ringCol = 0xffcc66;
      const ap = this.doorApproachWorld(b);
      const ground = worldToScreen(ap.x, ap.y);
      // Door visual anchor (matches drawIsoBuilding door)
      const door = worldToScreen(b.doorX + 0.5, b.doorY + 0.5);
      const r = 12 + Math.sin(this.time * 5) * 2;
      // Iso diamond on the walkable tile (same language as move marker)
      g.moveTo(ground.sx, ground.sy - r * 0.55);
      g.lineTo(ground.sx + r, ground.sy);
      g.lineTo(ground.sx, ground.sy + r * 0.55);
      g.lineTo(ground.sx - r, ground.sy);
      g.closePath();
      g.stroke({ color: ringCol, width: 2.2, alpha: pulse });
      g.moveTo(ground.sx, ground.sy - r * 0.28);
      g.lineTo(ground.sx + r * 0.5, ground.sy);
      g.lineTo(ground.sx, ground.sy + r * 0.28);
      g.lineTo(ground.sx - r * 0.5, ground.sy);
      g.closePath();
      g.fill({ color: ringCol, alpha: 0.18 * pulse });
      // Stem up to the door on the façade so the ring and door read as one target
      g.moveTo(ground.sx,ground.sy).lineTo(door.sx,door.sy-8)
        .stroke({ color:ringCol, width:1.4, alpha:.35*pulse });
      g.circle(door.sx,door.sy-8,5).stroke({ color:ringCol,width:1.5,alpha:.55*pulse });
      this.showHoverTip(
        ground.sx,
        ground.sy - 36,
        `${this.hover.label} — ${this.hover.action}`,
        ringCol,
      );
    } else if (this.hover.kind === "prop") {
      const p = snap.props.find((x) => x.id === this.hover!.id);
      if (!p || (p.readyIn && (p.kind==="car" || p.kind==="motorcycle"))) return;
      const { sx, sy } = worldToScreen(p.x, p.y);
      g.circle(sx, sy, 14 + Math.sin(this.time * 5) * 2);
      g.stroke({ color: 0xa0e080, width: 2, alpha: pulse });
      this.showHoverTip(sx, sy - 28, `${this.hover.label} — ${this.hover.action}`, 0xa0e080);
    }
  }

  /**
   * Walkable tile in front of an exterior door (where the enter ring should sit).
   * Door tiles sit on the shell edge; ring on the wall looks mid-façade.
   */
  private doorApproachWorld(b: BuildingPublic): { x: number; y: number } {
    const dx = b.doorX + 0.5;
    const dy = b.doorY + 0.5;
    const ex0 = b.ex0;
    const ey0 = b.ey0;
    const ex1 = b.ex1;
    const ey1 = b.ey1;
    if (ey1 != null && b.doorY >= ey1) return { x: dx, y: dy + 0.75 }; // south face → street south
    if (ey0 != null && b.doorY <= ey0) return { x: dx, y: dy - 0.75 }; // north
    if (ex1 != null && b.doorX >= ex1) return { x: dx + 0.75, y: dy }; // east
    if (ex0 != null && b.doorX <= ex0) return { x: dx - 0.75, y: dy }; // west
    return { x: dx, y: dy + 0.6 };
  }

  /**
   * True when a unit is visually behind an outdoor building mass (iso occlusion).
   * Used to switch full sprite → silhouette outline.
   */
  private unitOccludedByBuilding(ux: number, uy: number, snap: WorldSnapshot): boolean {
    if (snap.you.insideBuildingId) return false;
    return snap.buildings.some(b => b.kind!=="venue" && !this.fadedBuildings.has(b.id) && this.projectedBuildingContains(b, ux, uy));
  }

  private showHoverTip(sx: number, sy: number, text: string, color: number): void {
    let lab = this.labelPool.get("hoverTip");
    if (!lab) {
      lab = new Text({
        text,
        style: {
          fontSize: 12,
          fill: 0xffffff,
          fontWeight: "700",
          fontFamily: "system-ui,sans-serif",
        },
      });
      this.labelPool.set("hoverTip", lab);
      this.labels.addChild(lab);
    }
    lab.visible = true;
    lab.text = text;
    lab.style.fill = color;
    lab.x = sx - lab.width / 2;
    lab.y = sy;
  }

  private drawUnit(g: Graphics, u: UnitPublic, snap: WorldSnapshot, used: Set<string>): void {
    if (!snap.you.insideBuildingId && u.posseId !== snap.you.posseId && this.storefronts.obscures(u.x, u.y)) return;
    const vis = this.visuals.get(u.id) ?? {
      x: u.x,
      y: u.y,
      tx: u.x,
      ty: u.y,
      facing: u.facing,
      phase: 0,
      moving: false,
      predicted: false,
      predMode: "none" as const,
      predDirX: 0,
      predDirY: 0,
      lastServerX: u.x,
      lastServerY: u.y,
    };
    const posse = snap.posses.find((p) => p.id === u.posseId);
    const color = posse?.color ?? 0xaaaaaa;
    const mine = u.posseId === snap.you.posseId;
    const marked = u.id === snap.mission?.targetUnitId;
    const targeted = !mine && u.id === snap.you.orders?.targetId;
    const selected = mine && u.id === snap.you.selectedUnitId;
    const hover = this.hover?.kind==="unit" && this.hover.id===u.id && !snap.dialogue ? this.hover : null;
    const focusName = hover ? u.name + (selected || snap.shootout ? "" : " · "+hover.action) : null;
    const bulk = armorBulk(u.armor);
    const threat = threatPips(u);
    const isNpc = u.kind === "npc";
    const female = u.gender === "female";
    const isDancer = u.npcRole === "dancer" || !!u.dancerKey;

    // Directional walk cycle (screen flip + two-beat bob; keep feet planted)
    const speedNorm = moveSpeedTilesPerSec(u.stats?.speed ?? 5) / moveSpeedTilesPerSec(5);
    const walk = walkCycle(vis.phase, vis.moving && !isDancer, speedNorm);
    const bob = walk.bobY;
    const sway = walk.swayX;
    const flip = facingFlip(vis.facing);
    const lean = facingLean(vis.facing, vis.moving && !isDancer) + (isDancer ? 0 : walk.rock);
    const { sx, sy: floorY } = worldToScreen(vis.x, vis.y);
    const baseSy = floorY - (isDancer ? TWISTER.rise+6 : 0);
    const sy = baseSy + bob;

    // Contact shadows stay visible when the player hides the HUD.
    const shadow=this.contact;
    shadow.ellipse(
      sx + sway * 0.15,
      baseSy + 6,
      (11 + bulk) * walk.shadowW,
      4.2 * walk.shadowH,
    );
    shadow.fill({ color: 0x000000, alpha: 0.48 + (1 - walk.shadowH) * 0.12 });

    if (!u.alive) {
      // Hide sprite if any
      const deadSpr = this.unitSprites.get(u.id);
      if (deadSpr) deadSpr.visible = false;
      if (this.combat.burns.has(u.id)) return;
      g.ellipse(sx, baseSy + 4, 14, 7);
      g.fill({ color: 0x4a2020, alpha: 0.88 });
      g.ellipse(sx - 4, baseSy + 2, 3.5, 1.8);
      g.fill({ color: 0x6a1820, alpha: 0.65 });
      g.rect(sx - 8, baseSy - 2, 16, 4);
      g.fill({ color: shade(color, 0.5), alpha: 0.5 });
      return;
    }

    // Behind a building: silhouette outline only (full art would draw through façades)
    const occluded = this.unitOccludedByBuilding(vis.x, vis.y, snap);
    if (occluded) {
      const hideSpr = this.unitSprites.get(u.id);
      if (hideSpr) hideSpr.visible = false;
      const silCol = mine
        ? 0xffe080
        : isNpc
          ? 0xe1c8a6
          : posse?.hostile
            ? 0xff6060
            : 0xc0c0d0;
      const profile = crewOutline(modelCrewSkin(u), bulk, u.look);
      for (let i = 0; i < profile.length; i += 2) {
        profile[i] += sx;
        profile[i+1] += baseSy;
      }
      g.poly(profile).fill({color:0x17141c,alpha:.77}).stroke({color:silCol,width:1.4,join:"round"});
      g.poly(profile).fill({color:silCol,alpha:mine || hover ? .75 : .28});
      // Name only — keep readable through walls
      let lab = this.labelPool.get(u.id);
      if (!lab) {
        lab = new Text({
          text: u.name,
          resolution: 2,
          style: {
            fontSize: 11,
            fill: silCol,
            stroke: { color: 0x000000, width: 3 },
            fontWeight: "700",
            fontFamily: "system-ui,sans-serif",
          },
        });
        this.labelPool.set(u.id, lab);
        this.labels.addChild(lab);
      }
      lab.visible = true;
      lab.text = focusName ?? u.name;
      lab.style.fill = hover ? 0xfff2d2 : selected ? 0xffcc33 : silCol;
      lab.scale.set(mine ? Math.min(1.35,Math.max(1,1/this.zoom)) : 1);
      lab.x = sx - lab.width / 2;
      lab.y = baseSy - 40 - lab.height;
      if (!snap.you.insideBuildingId) {
        this.streetLabels.add({id:u.id,name:lab,mine,hover:!!hover,
          priority:hover ? 6 : selected ? 5 : mine ? 3 : marked || targeted ? 2 : 0},sx,baseSy-38,baseSy);
      }
      used.add(u.id);
      return;
    }

    // Reserve brackets for the current attack order. Names carry ordinary hover and affiliation.
    if (targeted) {
      for (const side of [-1,1]) {
        const x=sx+side*20;
        g.moveTo(x,baseSy-22).lineTo(x-side*5,baseSy-16).lineTo(x,baseSy-10)
          .stroke({color:0xff4b48,width:2.5});
      }
    }
    if (mine) {
      // Street-only boot rings sit underneath the sprites and combat indicators.
      if (!snap.you.insideBuildingId && !u.incapacitated && g.visible) {
        const r = selected ? 15 : 12;
        shadow.ellipse(sx,baseSy+5,r,r*.5).stroke({color:0x100e18,width:selected ? 4 : 3,alpha:.75});
        shadow.ellipse(sx,baseSy+5,r,r*.5).stroke({color:0xffce46,width:selected ? 2.3 : 1.4,alpha:selected ? 1 : .68});
      }
      const orders = snap.you.orders;
      if (orders?.engaged && !u.incapacitated) {
        const time = this.combat.reduced ? 0 : this.time;
        if (activeTicks(orders.readyAt, "heavy", snap.tick)) {
          // Segmented steel-blue guard at boot level. Leave the yellow selection ring visible.
          const y = baseSy + 5;
          for (const side of [-1, 1]) {
            g.poly([sx+side*3,y+10,sx+side*21,y+4,sx+side*21,y-4,sx+side*14,y-7])
              .stroke({color:0x79e8ff,width:2.5,alpha:.82+.14*Math.cos(time*6)});
          }
        }
        if (activeTicks(orders.readyAt, "gunner", snap.tick)) {
          for (const side of [-1, 1]) {
            const x = sx + side * 16;
            const y = baseSy - 7 + 2*Math.sin(10*time);
            for (const offset of [0, 5]) {
              g.poly([x-4,y+offset,x,y+offset-3,x+4,y+offset])
                .stroke({color:0xff9b4f,width:2});
            }
          }
        }
        if (orders.last?.patientId === u.id && snap.tick - orders.last.tick < TICK_HZ) {
          const y = baseSy - 32 - (this.combat.reduced ? 0 : (snap.tick - orders.last.tick) * .6);
          g.rect(sx-24,y-2,12,4).rect(sx-20,y-6,4,12).fill(0x83ffab);
        }
      }
    }

    // Weapon range ring — selected unit when fighting or outdoors in war zone
    if (
      mine &&
      u.id === snap.you.selectedUnitId &&
      u.alive &&
      !isNpc
    ) {
      const inCombat =
        !!posse?.hostile ||
        snap.you.action === "ENGAGING" ||
        snap.you.action === "ASSASSINATE" ||
        !!snap.shootout || !!snap.mission?.instanced;
      const warOutdoor =
        !snap.you.insideBuildingId &&
        !isSafeWorldPos(u.x, u.y, snap.you.insideBuildingId);
      if (inCombat || warOutdoor) {
        this.drawWeaponRangeRing(g, vis.x, vis.y, u.weapon, inCombat);
      }
    }

    // ——— Painted combat-scene sprite when available ———
    const guest = u.npcRole==="regular" ? this.twister.guestPose(u.id,this.combat.reduced) : undefined;
    const poseFacing = guest?.facing ?? this.combat.aim(u.id) ?? vis.facing;
    const companion=u.npcRole==="companion";
    const modelTex = isDancer || companion ? null : modelUnitTexture(modelCrewSkin(u), poseFacing, guest?.phase ?? vis.phase, guest?.dance ?? vis.moving,u.look);
    const aboard=snap.you.insideBuildingId===DAYDREAM.id;
    const performer=aboard && isDancer;
    const pulse=this.deck.beat;
    let tex = modelTex ?? unitTexture({
      id: u.id,
      name: u.name,
      female,
      isNpc,
      npcRole: u.npcRole,
      dancerKey: u.dancerKey,
      revealStage: performer ? this.deck.pose(u.dancerKey!) : u.revealStage,
    });
    const dancing=!!u.dancerKey && !this.combat.reduced && !!snap.you.clubTrack;
    if (tex && dancing) tex=this.show.pose(u.dancerKey!,u.revealStage??0,tex,this.twister.beat);
    let bh = 28 + bulk; // label offset height (sprite or procedural)

    if (tex) {
      let spr = this.unitSprites.get(u.id);
      if (!spr) {
        spr = new Sprite(tex);
        // Anchor near bottom of art so feet meet the tile (was 0.92 → floated)
        spr.anchor.set(0.5, modelTex ? MODEL_UNIT_ANCHOR_Y : 0.98);
        this.unitSprites.set(u.id, spr);
        this.unitSpriteLayer.addChild(spr);
      }
      if (spr.texture !== tex) spr.texture = tex;
      spr.anchor.set(0.5, modelTex ? MODEL_UNIT_ANCHOR_Y : 0.98);
      const targetH = modelTex ? (snap.shootout || this.crossing.layer.visible ? 94 : MODEL_UNIT_SPRITE_H)
        : companion ? 71 : performer ? 96 : dancing ? 93 : isDancer ? DANCER_SPRITE_H + (u.revealStage===2 ? 7 : 0) : UNIT_SPRITE_H;
      const scale = targetH / Math.max(1, tex.height);
      const sxMul = isDancer ? 1 : walk.scaleX;
      const syMul = isDancer ? 1 : walk.scaleY;
      spr.scale.set(modelTex ? scale : flip * scale * sxMul, modelTex ? scale : scale * syMul);
      spr.rotation = modelTex || isDancer ? 0 : lean * flip;
      spr.x = sx + (modelTex || isDancer ? 0 : sway);
      // Plant feet on the iso ground point (shadow sits just under)
      // Mild bob on body only — full bob floats sprites off the street
      spr.y = baseSy + 7 + (modelTex || isDancer ? 0 : bob * 0.45);
      spr.visible = true;
      spr.zIndex = baseSy;
      // Team tint: posse color wash (keep readable) × day/district atmosphere
      const lightTint = this.look.entityTint;
      if (mine) spr.tint = snap.you.insideBuildingId ? lightTint : lerpColor(lightTint,0xfff2db,.58);
      else if (isDancer) spr.tint = 0xffffff;
      else if (isNpc) spr.tint = mulTint(0xfff0dd, lightTint);
      else if (posse?.hostile) spr.tint = mulTint(0xffd0d0, lightTint);
      else spr.tint = mulTint(0xffffff, lightTint);
      if(companion){
        spr.scale.x=Math.abs(spr.scale.x);
        spr.tint=0xffffff;
        if(!this.combat.reduced)spr.rotation=.02*Math.sin(this.time*1.65);
      }
      if (guest) {
        spr.x+=guest.x;
        spr.y+=guest.y;
        spr.rotation=guest.rotation;
        spr.tint=hover ? 0xffffff : guest.tint;
      }
      if(aboard && !this.combat.reduced && !vis.moving && !u.incapacitated){
        if(performer) spr.scale.x=Math.abs(spr.scale.x);
        else if(mine){
          const t=pulse*Math.PI+u.id.length;
          spr.rotation=.058*Math.sin(t);
          spr.y-=Math.max(0,Math.sin(t*2))*2.6;
          spr.scale.y*=1-.04*Math.cos(t*2);
        }
      }
      this.combat.react(spr, u.id);
      if (u.burning) this.combat.scorch(u.id, spr);
      if(modelTex)this.wetFooting.reflect(spr, this.crossing.layer.visible ? 1 : this.look.wet,
        !snap.you.insideBuildingId && mine ? .42-.17*this.look.neon : 0);
      if (u.incapacitated) spr.tint = 0x99767b;
      // The baked model contains transparent headroom. Anchor the gauges to the figure.
      bh = targetH * (modelTex ? .5 : dancing ? .84 : isDancer ? .92 : .85);
      used.add(u.id);
    } else {
      // Hide any stale sprite
      const old = this.unitSprites.get(u.id);
      if (old) old.visible = false;

      // ——— Procedural detailed goon (fallback) — 8-dir lean + leg stride ———
      const bodyLean = lean * 10 * flip; // screen-px torso shift
      const headOff = flip * 1.8 + bodyLean * 0.3;
      const legL = walk.legL;
      const legR = walk.legR;
      // Boots (facing: lead foot slightly forward in screen X)
      g.roundRect(sx - 6.5 + sway * 0.2 + flip * 0.5, baseSy + 4 + legL, 5, 4, 1);
      g.fill({ color: 0x1a1a22 });
      g.roundRect(sx + 1.5 + sway * 0.2 + flip * 0.5, baseSy + 4 + legR, 5, 4, 1);
      g.fill({ color: 0x1a1a22 });
      // Legs
      g.rect(sx - 5.5 + sway * 0.2 + flip * 0.4, baseSy - 2 + legL, 4.5, 9);
      g.fill({ color: 0x0a0810 });
      g.rect(sx - 5 + sway * 0.2 + flip * 0.4, baseSy - 2 + legL, 3.5, 8);
      g.fill({ color: 0x2a2a38 });
      g.rect(sx + 1.5 + sway * 0.2 + flip * 0.4, baseSy - 2 + legR, 4.5, 9);
      g.fill({ color: 0x0a0810 });
      g.rect(sx + 2 + sway * 0.2 + flip * 0.4, baseSy - 2 + legR, 3.5, 8);
      g.fill({ color: 0x2a2a38 });

      const bw = 14 + bulk * 2;
      bh = 20 + bulk;
      const bodyColor =
        u.armor === "plate"
          ? 0x5a6a78
          : u.armor === "kevlar"
            ? 0x3a4a42
            : u.armor === "leather"
              ? 0x4a3038
              : female
                ? lerpColor(shade(color, 0.9), 0xc04080, 0.25)
                : shade(color, 0.9);

      const bx = sway + bodyLean;
      // Torso outline + fill
      g.roundRect(sx - bw / 2 - 1.5 + bx, sy - bh - 4, bw + 3, bh + 3, 3);
      g.fill({ color: 0x0a0810 });
      g.roundRect(sx - bw / 2 + bx, sy - bh - 3, bw, bh, 3);
      g.fill({ color: bodyColor });
      // Jacket open / shirt
      g.rect(sx - 2 + bx, sy - bh + 2, 4, bh - 6);
      g.fill({ color: female ? 0xc03040 : 0xe8e8e8, alpha: 0.35 });
      g.rect(sx - bw / 2 + 2 + bx, sy - bh + 1, bw - 4, 3);
      g.fill({ color: 0xffffff, alpha: 0.1 });

      if (mine) {
        g.roundRect(sx - bw / 2 + bx, sy - bh - 3, bw, bh, 3);
        g.stroke({ color: 0xffe080, width: 1.4, alpha: 0.9 });
      }
      if (isNpc) {
        g.roundRect(sx - bw / 2 + bx, sy - bh - 3, bw, bh, 3);
        g.stroke({ color: 0x70e0ff, width: 1.1, alpha: 0.65 });
      }
      // Bandana
      if (!mine && !isNpc) {
        g.rect(sx - 6 + bx * 0.5 + headOff * 0.3, sy - bh - 10, 12, 3.5);
        g.fill({ color: shade(color, 1.15) });
      }
      if (posse?.hostile && !mine) {
        g.circle(sx + bw / 2 + 3 + bx, sy - bh - 6, 4);
        g.fill({ color: 0xff3040 });
      }
      if (bulk >= 2) {
        g.rect(sx - bw / 2 + 2 + bx, sy - bh + 4, bw - 4, 2.5);
        g.fill({ color: 0x9aafc0, alpha: 0.5 });
      }

      // Arms — weapon-side arm slightly forward along facing
      g.roundRect(sx - bw / 2 - 3 + bx, sy - bh + 4, 4, 10, 1);
      g.fill({ color: bodyColor });
      g.roundRect(sx + bw / 2 - 1 + bx, sy - bh + 4, 4, 10, 1);
      g.fill({ color: bodyColor });

      // Head (offset toward face direction)
      const hx = sx + bx * 0.5 + headOff;
      g.circle(hx, sy - bh - 6, 6.2);
      g.fill({ color: 0x0a0810 });
      g.circle(hx, sy - bh - 6, 5.4);
      g.fill({ color: isNpc ? 0xd0b090 : female ? 0xf0c8a8 : 0xe8c8a0 });
      // Eyes biased toward facing
      g.circle(hx - 1.5 + flip * 0.6, sy - bh - 7, 1.1);
      g.fill({ color: 0x1a1a1a });
      g.circle(hx + 2 + flip * 0.6, sy - bh - 7, 1.1);
      g.fill({ color: 0x1a1a1a });
      // Hair
      g.ellipse(hx, sy - bh - 10, 5, 2.5);
      g.fill({ color: female ? 0x1a1018 : 0x2a2018 });

      this.drawWeapon(g, sx + bx + flip * 2, sy - bh / 2 - 2, u.weapon, mine, vis.facing);
      used.add(u.id);
    }

    // Both sheets were photographed on the same skeleton. Mirror the body
    // transform, including recoil, so the hand and grip stay together.
    const held = modelTex && !isNpc ? modelUnitTexture(`weapon-${u.weapon}`, poseFacing, vis.phase, vis.moving) : null;
    let attachment = this.weaponSprites.get(u.id);
    if (held) {
      const body = this.unitSprites.get(u.id)!;
      if (!attachment) {
        attachment = new Sprite(held);
        this.weaponSprites.set(u.id, attachment);
        this.unitSpriteLayer.addChild(attachment);
      }
      attachment.visible = true;
      if (attachment.texture !== held) attachment.texture = held;
      attachment.position.copyFrom(body.position);
      attachment.anchor.copyFrom(body.anchor);
      attachment.scale.copyFrom(body.scale);
      attachment.tint = body.tint;
      attachment.rotation = body.rotation;
      attachment.zIndex = body.zIndex + .001;
    } else if (attachment) attachment.visible = false;

    // Threat pips / HP / labels (shared)
    if (threat > 0 && !mine && !isNpc && !snap.shootout) {
      for (let i = 0; i < threat; i++) {
        g.rect(sx - threat * 3 + i * 6, sy - bh - 14, 4, 3);
        g.fill({ color: i < 3 ? 0x60c080 : 0xffcc33 });
      }
    }

    const showHealth = snap.shootout || snap.mission?.instanced || posse?.hostile ||
      (u.health < u.maxHealth && (!mine || !snap.you.inSafeZone || hover));
    if (showHealth) {
      const hp = Math.max(0, Math.min(1, u.health / u.maxHealth));
      const bar = sy-bh-19;
      const tint = mine ? hp < .26 ? 0xffaa3a : 0x59ecae : 0xff5350;
      g.roundRect(sx-18,bar,36,6,1.5).fill(0x120f18);
      g.rect(sx-17,bar+1,34*hp,4).fill(tint);
      for (const offset of [-8.5,0,8.5]) g.rect(sx+offset,bar+1,1,4).fill({color:0x120f18,alpha:.63});
    }

    // Indoors: hide own-posse name tags — small rooms get unreadable with 4 labels
    const hideOwnNameIndoors = mine && !!snap.you.insideBuildingId && !u.incapacitated && !hover;
    const name = u.incapacitated ? "✚ DOWN" : focusName ?? (snap.shootout ? u.name : u.name.replace(/^The /, "").split(" ")[0] ?? u.name);
    let lab = this.labelPool.get(u.id);
    if (!lab) {
      lab = new Text({
        text: name,
        resolution: 2,
        style: {
          fontSize: 11,
          fill: 0xffffff,
          fontWeight: "700",
          fontFamily: "system-ui,sans-serif",
          stroke: { color: 0x000000, width: 3 },
        },
      });
      this.labelPool.set(u.id, lab);
      this.labels.addChild(lab);
    }
    if (hideOwnNameIndoors || (guest && !hover)) {
      lab.visible = false;
    } else {
      lab.visible = true;
      if (lab.text !== name) lab.text = name;
      lab.style.fill = u.incapacitated ? 0xff6f5d : hover ? 0xfff1c9 : marked ? 0xffcf49
        : mine ? 0xffe080 : isDancer ? 0xffefcf : u.npcRole==="civilian" ? 0xc0d3ba : isNpc ? 0xf8dbc0
        : snap.shootout || targeted || posse?.hostile || threat>=3 ? 0xffa0a0 : 0xe8e8e8;
      const street = !snap.you.insideBuildingId;
      lab.scale.set(street && (mine || hover) ? Math.max(1,Math.min(1.35,1/this.zoom)) :
        (snap.you.clubTrack || snap.shootout || snap.mission?.instanced) ? Math.max(1,Math.min(snap.you.clubTrack ? 1.64 : 1.25,1/this.zoom)) : 1);
      lab.x = sx - lab.width / 2;
      lab.y = (street ? baseSy - bh - (showHealth ? 23 : threat && !mine && !isNpc ? 18 : 10) - (selected ? 10 : 0)
        : sy - bh - (isDancer ? 6 : 18)) - lab.height;
      if (hover && !street) {
        g.roundRect(lab.x-5,lab.y-1,lab.width+10,lab.height+2,4).fill({color:0x090912,alpha:.86});
      }
      used.add(u.id);
    }

    // AI combat role badge (RUSH / HOLD / FLEE) when hostile
    if (!snap.shootout && !mine && !isNpc && !u.incapacitated && (marked || u.aiRole && (posse?.hostile || threat >= 1))) {
      const rid = u.id + ":role";
      const rtxt = marked ? "TARGET" : aiRoleLabel(u.aiRole!);
      let rl = this.labelPool.get(rid);
      if (!rl) {
        rl = new Text({
          text: rtxt,
          resolution:2,
          style: {
            fontSize: 9,
            fill: 0xff8060,
            fontWeight: "800",
            fontFamily: "system-ui,sans-serif",
            stroke: { color: 0x1a0808, width: 3 },
          },
        });
        this.labelPool.set(rid, rl);
        this.labels.addChild(rl);
      }
      rl.visible = true;
      if (rl.text !== rtxt) rl.text = rtxt;
      rl.style.fill =
        marked ? 0xffda67 : u.aiRole === "rusher" ? 0xff6040 : u.aiRole === "coward" ? 0xffcc66 : 0xffa090;
      rl.x = sx - rl.width / 2;
      rl.y = lab.y - rl.height + 2;
      used.add(rid);
    }

    if (!snap.shootout && !mine && !isNpc && !u.incapacitated && (!snap.mission?.instanced || this.hover?.id === u.id) &&
        (threat >= 2 || u.armor !== "none" || u.aiRole)) {
      const gid = u.id + ":g";
      const gtxt = `${u.weapon}${u.armor !== "none" ? " · " + u.armor : ""}`;
      let gl = this.labelPool.get(gid);
      if (!gl) {
        gl = new Text({
          text: gtxt,
          resolution: 2,
          style: { fontSize: 9, fill: 0xc5d4e2, fontFamily: "system-ui,sans-serif", stroke:{color:0x12101b,width:3} },
        });
        this.labelPool.set(gid, gl);
        this.labels.addChild(gl);
      }
      gl.visible = true;
      if (gl.text !== gtxt) gl.text = gtxt;
      gl.x = sx - gl.width / 2;
      gl.y = baseSy + 15;
      used.add(gid);
    }

    if (!snap.you.insideBuildingId && lab.visible) {
      const role = used.has(u.id+":role") ? this.labelPool.get(u.id+":role") : undefined;
      const gear = used.has(u.id+":g") ? this.labelPool.get(u.id+":g") : undefined;
      const priority = hover ? 6 : u.incapacitated ? 5 : selected ? 4 : mine ? 3 :
        targeted || marked ? 2 : role || isNpc && u.npcRole !== "civilian" ? 1 : 0;
      this.streetLabels.add({id:u.id,name:lab,mine,role,gear,hover:!!hover,priority},sx,
        lab.y+lab.height+3,baseSy);
    }
    if (selected) {
      const top = !snap.you.insideBuildingId ? lab.y+lab.height+10 : hideOwnNameIndoors ? sy-bh-8 : lab.y-2;
      g.moveTo(sx, top);
      g.lineTo(sx - 5, top - 7);
      g.lineTo(sx + 5, top - 7);
      g.closePath();
      g.fill({ color: 0xffcc33 }).stroke({color:0x21171a,width:1.3});
    }
  }

  /** Iso-approx range circle so players can read engage distance. */
  private drawWeaponRangeRing(
    g: Graphics,
    wx: number,
    wy: number,
    weapon: WeaponId,
    hot: boolean,
  ): void {
    const range = WEAPONS[weapon]?.range ?? 4;
    // Approximate isometric ellipse from world-radius samples
    const steps = 64;
    const room = this.lastSnap && this.getInteriorBuilding(this.lastSnap);
    const bounds = room && this.interiorBounds(room);
    let drawing = false, visible = false;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const x = wx + Math.cos(a) * range, y = wy + Math.sin(a) * range;
      if (bounds && (x < bounds.x0 || x > bounds.x1 + 1 || y < bounds.y0 || y > bounds.y1 + 1)) {
        drawing = false;
        continue;
      }
      const p = worldToScreen(x, y);
      if (drawing) {
        g.lineTo(p.sx, p.sy);
        visible = true;
      } else g.moveTo(p.sx, p.sy);
      drawing = true;
    }
    if (!visible) return;
    const col =
      weapon === "shotgun" || weapon === "pipe" || weapon === "switchblade"
        ? 0xff8060
        : weapon === "minigun" || weapon === "tommy"
          ? 0xffc040
          : 0x80d0ff;
    g.stroke({
      color: col,
      width: hot ? 1.6 : 1.1,
      alpha: hot ? 0.42 + Math.sin(this.time * 5) * 0.08 : 0.22,
    });
  }

  private drawWeapon(
    g: Graphics,
    sx: number,
    sy: number,
    weapon: string,
    mine: boolean,
    facing: number,
  ): void {
    // Aim along iso screen direction of facing (not just L/R)
    const flip = facingFlip(facing);
    const { dx, dy } = facingToDir(facing);
    const scrX = (dx - dy) * 0.55;
    const scrY = (dx + dy) * 0.28;
    const len =
      weapon === "minigun"
        ? 18
        : weapon === "shotgun" || weapon === "tommy"
          ? 15
          : weapon === "flamethrower" || weapon === "uzi"
            ? 13
            : weapon === "pipe" || weapon === "switchblade"
              ? 11
              : 9;
    const col = mine ? 0xe8e0d0 : 0xb0b0b0;
    const dark = 0x3a3a42;
    const ox = sx + flip * 5;
    const oy = sy;
    const x1 = ox + scrX * len;
    const y1 = oy + scrY * len;
    const thick =
      weapon === "minigun" ? 4 : weapon === "shotgun" || weapon === "tommy" ? 2.5 : 2;

    if (weapon === "pipe" || weapon === "switchblade") {
      g.moveTo(ox, oy);
      g.lineTo(x1, y1);
      g.stroke({ color: col, width: 2.2 });
    } else if (weapon === "pistol") {
      g.moveTo(ox, oy);
      g.lineTo(x1, y1);
      g.stroke({ color: dark, width: 3 });
    } else if (weapon === "uzi" || weapon === "tommy") {
      g.moveTo(ox, oy);
      g.lineTo(x1, y1);
      g.stroke({ color: dark, width: thick });
      if (weapon === "tommy") {
        g.circle(ox + scrX * 6, oy + scrY * 6 + 3, 2.5);
        g.fill({ color: 0x4a4a4a });
      }
    } else if (weapon === "minigun") {
      g.moveTo(ox, oy);
      g.lineTo(x1, y1);
      g.stroke({ color: dark, width: 5 });
      g.circle(x1, y1, 3.5);
      g.fill({ color: 0x5a5a62 });
      g.circle(ox + scrX * 4, oy + scrY * 4 + 3, 2);
      g.fill({ color: 0x3a3a42 });
    } else if (weapon === "shotgun") {
      g.moveTo(ox, oy);
      g.lineTo(x1, y1);
      g.stroke({ color: col, width: 2.4 });
    } else if (weapon === "flamethrower") {
      g.moveTo(ox, oy);
      g.lineTo(x1, y1);
      g.stroke({ color: dark, width: 3 });
      g.circle(x1, y1 - 1, 3);
      g.fill({ color: 0xff6020, alpha: 0.8 });
    } else {
      g.moveTo(ox, oy);
      g.lineTo(x1, y1);
      g.stroke({ color: dark, width: 2.5 });
    }
  }


  private interiorFit(bounds: { x0: number; y0: number; x1: number; y1: number }): number {
    const span = bounds.x1 - bounds.x0 + bounds.y1 - bounds.y0 + 2;
    const mobile = this.app.screen.width <= 900;
    if(this.venue) {
      const {width,height}=this.app.screen;
      return Math.max(.44,Math.min(1.6,(width-(mobile?14:290))/614,(height-(mobile?130:142))/427));
    }
    if(this.lastSnap?.you.insideBuildingId==="club_neon") {
      const {width,height}=this.app.screen;
      // Keep the bar and the entire jukebox tappable at opposite sides on a phone.
      if (width < 520) return Math.min(.77, width/686);
      return Math.max(MIN_ZOOM, Math.min(1.65, (width-(mobile?15:300))/825, (height-118)/586));
    }
    if(this.lastSnap?.mission?.id==="neon_crossfire") {
      const {width,height}=this.app.screen;
      const fit=Math.max(width/CROSSING_WIDTH, height/(CROSSING_WIDTH*.5));
      return Math.max(MIN_ZOOM,Math.min(MAX_INTERIOR_ZOOM,fit,width/458,(height-120)/272));
    }
    const availableW = this.app.screen.width - (mobile ? 32 : 330);
    if (this.lastSnap?.shootout || this.lastSnap?.mission?.instanced) {
      const roomW = span * TILE_W / 2;
      const roomH = span * TILE_H / 2 + (this.lastSnap?.shootout ? 202 : 130);
      return Math.max(MIN_ZOOM, Math.min(MAX_INTERIOR_ZOOM, (availableW+8) / roomW,
        (this.app.screen.height - (mobile ? 244 : 162)) / roomH));
    }
    const availableH = this.app.screen.height - (mobile ? 330 : 180);
    return Math.max(MIN_ZOOM, Math.min(MAX_INTERIOR_ZOOM, availableW / (span * TILE_W / 2 + 54), availableH / (span * TILE_H / 2 + 110)));
  }

  private updateCamera(dt: number): void {
    const snap = this.lastSnap;
    const insideB = snap ? this.getInteriorBuilding(snap) : null;
    const bounds = insideB ? this.interiorBounds(insideB) : null;
    const indoors = !!(insideB && bounds);

    const w = this.app.screen.width;
    const h = this.app.screen.height;
    if (indoors && this.snapCamera) {
      if (!this.wasInside) this.outdoorZoomTarget = this.zoomTarget;
      this.interiorZoomLocked = true;
    } else if (!indoors && this.wasInside) {
      this.interiorZoomLocked = false;
      this.zoomTarget = this.outdoorZoomTarget;
    }
    this.wasInside = indoors;

    // The follow filter only sees the world point. Filtering a top-left
    // corner couples scale to translation and makes the crew lurch sideways.
    let x = this.followX, y = this.followY;
    if (bounds) {
      if (this.interiorZoomLocked) this.zoomTarget = this.interiorFit(bounds);
      const weight = snap?.you.clubTrack || this.venue ? (this.interiorZoomLocked ? 1 : .34)
        : snap?.shootout || snap?.mission?.instanced ? 1 : .72;
      x += ((bounds.x0 + bounds.x1 + 1) / 2 - x) * weight;
      y += ((bounds.y0 + bounds.y1 + 1) / 2 - y) * weight;
    }
    const { sx, sy } = worldToScreen(x, y);
    const k = this.snapCamera ? 1 : 1 - Math.exp(-18 * dt);
    this.focusX += (sx - this.focusX) * k;
    this.focusY += (sy - this.focusY) * k;
    this.zoom = this.snapCamera || this.pinchZoom
      ? this.zoomTarget : easeZoom(this.zoom, this.zoomTarget, dt);
    this.snapCamera = this.pinchZoom = false;

    this.root.scale.set(this.zoom);
    const crossing = snap?.mission?.id==="neon_crossfire";
    this.root.x = w / 2 + (indoors && w > 900 && !crossing ? 95 : 0) - this.focusX * this.zoom;
    const lift = this.venue ? (w<=900 ? 0 : 42*this.zoom) : snap?.you.clubTrack ? (w>720 ? 70 : 18)*this.zoom : crossing ? 9*this.zoom : snap?.shootout ? 48 * this.zoom - (w <= 900 ? 16 : 0) : snap?.mission?.instanced ? (snap.mission.vault ? 39 : 51)*this.zoom + (w <= 500 && h >= 720 ? 20 : 0) : 0;
    this.root.y = h / 2 + lift - this.focusY * this.zoom;

    if (this.viewportW !== w || this.viewportH !== h ||
        Math.abs(sx - this.viewportX) > 128 || Math.abs(sy - this.viewportY) > 128) {
      this.mapRedrawPending = true;
    }
  }

  /** Canvas client coords → world tiles (respects zoom + camera). */
  screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.app.screen.width / Math.max(1, rect.width);
    const scaleY = this.app.screen.height / Math.max(1, rect.height);
    const mx = (clientX - rect.left) * scaleX;
    const my = (clientY - rect.top) * scaleY;
    // Inverse of root transform: worldScreen = (screen - root.pos) / zoom
    const lx = (mx - this.root.x) / this.zoom;
    const ly = (my - this.root.y) / this.zoom;
    return isoScreenToWorld(lx, ly);
  }

  /** Aim at the visible body instead of the floor tile under the pointer.
   * This matters when two rivals overlap along the projection axis. */
  pickRival(clientX: number, clientY: number): string | null {
    const s = this.lastSnap;
    if (!s) return null;
    const t = this.screenToWorld(clientX, clientY);
    const p = worldToScreen(t.x, t.y);
    let nearest = 1;
    let id: string | null = null;
    for (const u of s.units) {
      if (!u.alive || u.incapacitated || u.kind === "npc" || u.posseId === s.you.posseId) continue;
      if (s.party?.members.some(m => m.posseId === u.posseId)) continue;
      const v = this.visuals.get(u.id) ?? u;
      const {sx,sy} = worldToScreen(v.x,v.y);
      const distance = Math.hypot((p.sx - sx) / Math.max(18, 15 / this.zoom), (p.sy - sy + 18) / 31);
      if (distance < nearest) {
        nearest = distance;
        id = u.id;
      }
    }
    return id;
  }

  // Prefer the nearest visible torso on the dance floor, including in front
  // of the table and jukebox. Use the same hit test for hovering and tapping.
  private floorContact(snap:WorldSnapshot, sx:number, sy:number):string|null {
    let score=1;
    let contact:string|null=null;
    for (const u of snap.units) {
      if (!u.alive || u.kind!=="npc" || u.dancerKey) continue;
      const sprite=this.unitSprites.get(u.id);
      if (!sprite?.visible) continue;
      const companion=u.npcRole==="companion";
      const d=Math.hypot((sx-sprite.x)/Math.max(17,15/this.zoom),
        (sy-sprite.y+(companion?34:23))/Math.max(companion?38:28,17/this.zoom));
      if (d<score) { score=d; contact=u.id; }
    }
    return contact;
  }

  pickStation(clientX:number, clientY:number) {
    if(this.lastSnap?.you.insideBuildingId===DAYDREAM.id)return;
    if(this.venue){
      const point=this.screenToWorld(clientX,clientY);
      const {sx,sy}=worldToScreen(point.x-VENUE_ROOM.x,point.y-VENUE_ROOM.y);
      // Screen-space projection of the row on the west wall, from x=31.
      if(sx>=-202 && sx<=7 && sy+sx*.5>=-42 && sy+sx*.5<=44)return VENUE_SEARCH;
      return;
    }
    if (!this.lastSnap?.you.clubTrack) return;
    const point=this.screenToWorld(clientX,clientY);
    const {sx,sy}=worldToScreen(point.x,point.y);
    if (this.floorContact(this.lastSnap,sx,sy)) return;
    return CLUB_STATIONS.find((s,i)=>{
      const p=worldToScreen(s.x,s.y);
      return Math.abs(sx-p.sx)<(i ? 45 : 28) && sy>p.sy-88 && sy<p.sy+12;
    });
  }

  pickUnit(clientX: number, clientY: number, radius = 1.35): string | null {
    const snap = this.lastSnap;
    if (!snap) return null;
    const w = this.screenToWorld(clientX, clientY);
    let best: UnitPublic | null = null;
    let bestD = radius;
    if (snap.you.clubTrack || snap.you.insideBuildingId===DAYDREAM.id || this.venue) {
      const point=worldToScreen(w.x,w.y);
      const contact=this.floorContact(snap,point.sx,point.sy);
      if (contact) return contact;
      for (const u of snap.units) {
        if (!u.dancerKey) continue;
        const p=worldToScreen(u.x,u.y);
        const z=p.sy-TWISTER.rise-point.sy;
        if (Math.abs(point.sx-p.sx)<Math.max(25,17/this.zoom) && z>=-11 && z<=DANCER_SPRITE_H+23) return u.id;
      }
    }
    for (const u of snap.units) {
      if (!u.alive || u.npcRole==="regular" || (this.riding.has(u.posseId) && !u.ride)) continue;
      const v = this.visuals.get(u.id) ?? u;
      // Prefer taller dancer sprites (easier to click on stage)
      const r = u.npcRole === "dancer" || u.dancerKey ? Math.max(radius, 2.1) : radius;
      const d = Math.hypot(v.x - w.x, v.y - w.y);
      if (d < r && d < bestD) {
        bestD = d;
        best = u;
      }
    }
    return best?.id ?? null;
  }

  pickBuilding(clientX: number, clientY: number): BuildingPublic | null {
    const snap = this.lastSnap;
    if (!snap) return null;
    const w = this.screenToWorld(clientX, clientY);

    if (snap.shootout) return null;
    // Indoors: click near EXIT door (generous — own-crew picks used to steal the click)
    if (snap.you.insideBuildingId) {
      const b = this.getInteriorBuilding(snap);
      if (b?.exitX != null && b.exitY != null) {
        const point = worldToScreen(w.x,w.y);
        const sign = this.exitSign;
        const dx = Math.abs(point.sx-sign.x);
        const dy = point.sy-sign.y;
        // Keep the entire sign and a 44 CSS pixel high target hittable at phone zoom.
        if (sign.parent && dx <= 35*sign.scale.x && Math.abs(dy) <= 22*sign.scale.y) return b;
        if (snap.mission?.instanced && b.iy0 != null && b.exitY < b.iy0 &&
            dx < 22 && dy > -23 && dy < 68) return b;
        const tile = worldToScreen(b.exitX+.5,b.exitY+.5);
        if (Math.abs(point.sx-tile.sx)/32 + Math.abs(point.sy-tile.sy)/16 <= 1.1) return b;
      }
      return null;
    }

    const pier=worldToScreen(w.x-DAYDREAM.doorX-.5,w.y-DAYDREAM.doorY-.5);
    if(Math.abs(pier.sx)<=44 && Math.abs(pier.sy+28)<=23)
      return snap.buildings.find(b=>b.id===DAYDREAM.id)??null;
    const shop=this.storefronts.frontDoor(w.x,w.y);
    if(shop)return snap.buildings.find(b=>b.id===shop)??null;
    let best: BuildingPublic | null = null;
    let bestD = 2.2;
    for (const b of snap.buildings) {
      if (b.ex0 == null) continue;
      // Prefer door hit
      const dd = Math.hypot(b.doorX + 0.5 - w.x, b.doorY + 0.5 - w.y);
      if (dd < bestD) {
        bestD = dd;
        best = b;
      }
      // Footprint soft hit
      if (
        w.x >= b.ex0! - 0.3 &&
        w.x <= b.ex1! + 1.3 &&
        w.y >= b.ey0! - 0.3 &&
        w.y <= b.ey1! + 1.3
      ) {
        const cx = (b.ex0! + b.ex1! + 1) / 2;
        const cy = (b.ey0! + b.ey1! + 1) / 2;
        const d = Math.hypot(cx - w.x, cy - w.y);
        if (d < bestD + 1.5) {
          bestD = Math.min(bestD, d);
          best = b;
        }
      }
    }
    return best;
  }

  pickRex(clientX: number, clientY: number): boolean {
    if (this.lastSnap?.you.insideBuildingId) return false;
    const p = this.screenToWorld(clientX, clientY);
    return this.storefronts.hitsRex(p.x,p.y);
  }

  pickStoryStop(clientX: number, clientY: number): PropPublic | null {
    const snap = this.lastSnap;
    if (!snap?.you.wire || snap.you.insideBuildingId) return null;
    const point = this.screenToWorld(clientX, clientY);
    const p = worldToScreen(point.x, point.y);
    for (const { id } of wireStops(snap.you.wire)) {
      const prop = snap.props.find(v => v.id === id);
      if (!prop) continue;
      const {sx, sy} = worldToScreen(prop.x, prop.y);
      if (Math.abs(p.sx - sx) < (sy - p.sy > 66 ? 64 : 22) && p.sy >= sy - 102 && p.sy <= sy + 10) return prop;
    }
    return null;
  }

  pickTraffic(clientX: number, clientY: number) {
    if (!this.lastSnap || this.lastSnap.you.insideBuildingId || this.riding.has(this.lastSnap.you.posseId)) return;
    const w = this.screenToWorld(clientX,clientY);
    const pointer = worldToScreen(w.x,w.y);
    return this.street.passingCar(pointer.sx,pointer.sy);
  }

  pickProp(clientX: number, clientY: number, radius = 1.4): PropPublic | null {
    const snap = this.lastSnap;
    if (!snap) return null;
    const w = this.screenToWorld(clientX, clientY);
    let best: PropPublic | null = null;
    let bestD = radius;
    const pointer = worldToScreen(w.x,w.y);
    for (const p of snap.props ?? []) {
      if (p.kind === "car" || p.kind === "motorcycle") {
        if (p.readyIn) continue;
        const {sx,sy} = worldToScreen(p.x,p.y);
        const dx = pointer.sx-sx, dy = pointer.sy-sy;
        const bike = p.kind === "motorcycle";
        if (Math.abs(dx) < (bike ? 20 : 34) && Math.abs(dy+14) < (bike ? 15 : 21)) return p;
      }
      const d = Math.hypot(p.x - w.x, p.y - w.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  clearHover(): void {
    this.hover=null;
  }

  /** Update hover target from pointer; returns cursor CSS hint. */
  updateHover(clientX: number, clientY: number, offerRex = false): string {
    const snap = this.lastSnap;
    if (!snap) {
      this.hover = null;
      return "default";
    }
    if (snap.you.respawnIn != null && snap.you.respawnIn > 0) {
      this.hover = null;
      return "default";
    }

    const exit = snap.you.insideBuildingId && this.pickBuilding(clientX,clientY);
    if (exit && !snap.dialogue) {
      this.hover = {kind:"building",id:exit.id,label:"EXIT",action:""};
      return "pointer";
    }
    if ((offerRex && this.pickRex(clientX, clientY)) || this.pickTraffic(clientX, clientY) || this.pickStation(clientX,clientY)) {
      this.hover = null;
      return "pointer";
    }
    const unitId = (!snap.you.inSafeZone && this.pickRival(clientX, clientY)) || this.pickUnit(clientX, clientY, 1.5);
    if (unitId) {
      const u = snap.units.find((x) => x.id === unitId);
      if (u) {
        if (u.posseId === snap.you.posseId) {
          this.hover = { kind: "unit", id: u.id, label: u.name, action: "Select" };
          return "pointer";
        }
        if (u.kind === "npc") {
          this.hover = { kind: "unit", id: u.id, label: u.name, action: u.dancerKey ? "Meet" : u.npcRole==="civilian" ? "Civilian" : u.npcRole === "thug" ? "Recruit" : "Talk" };
          return "pointer";
        }
        // Rival / other player
        const inSafe = snap.you.inSafeZone || (!snap.you.insideBuildingId && u.y < SAFE_Y_MAX);
        const ally = snap.party?.members.some(m => m.posseId === u.posseId);
        this.hover = {
          kind: "unit",
          id: u.id,
          label: u.name,
          action: ally ? "Party" : inSafe ? "Safe zone" : u.kind.startsWith("ai_") ? "Fire" : "RMB Attack",
        };
        return ally || inSafe ? "help" : "crosshair";
      }
    }

    const b = !snap.you.insideBuildingId && this.pickBuilding(clientX,clientY);
    if (b) {
      this.hover = {kind:"building",id:b.id,label:b.name,action:"Enter"};
      return "pointer";
    }

    const p = this.pickProp(clientX, clientY);
    if (p) {
      const label = p.label ?? p.kind;
      const base = propHustleAction(p.kind);
      const action =
        p.readyIn != null && p.readyIn > 0 ? `Wait ~${p.readyIn}s` : base;
      this.hover = { kind: "prop", id: p.id, label, action };
      return "pointer";
    }

    this.hover = null;
    return "default";
  }

  leaderWorldPos(): { x: number; y: number } | null {
    if (!this.lastSnap || !this.localPosseId) return null;
    const me =
      this.lastSnap.units.find(
        (u) =>
          u.posseId === this.localPosseId && (u.isPlayerLeader || u.kind === "player"),
      ) ?? this.lastSnap.units.find((u) => u.posseId === this.localPosseId);
    if (!me) return null;
    const v = this.visuals.get(me.id);
    return { x: v?.x ?? me.x, y: v?.y ?? me.y };
  }

  distToLeader(x: number, y: number): number {
    const p = this.leaderWorldPos();
    if (!p) return Infinity;
    return Math.hypot(p.x - x, p.y - y);
  }
}

// re-export for callers that need range constant from view usage
export { INTERACT_RANGE };
