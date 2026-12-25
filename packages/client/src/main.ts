import {
  ARMORS,
  MARLOWE, DAYDREAM, DECK_ACTS, CLUB_STATIONS, DANCERS, TWISTER, VENUES, VENUE_SEARCH,
  TICK_HZ,
  RECRUITS,
  TRADES,
  crewRank,
  combatPreviewLine,
  DAY_PHASE_LABEL,
  WEATHER_LABEL,
  dayPhaseFromTick,
  weatherFromTick,
  wireStops,
  DEFAULT_REALM_ID,
  formatWeaponAmmo,
  heatBand,
  INTERACT_RANGE,
  isUnlimitedAmmo,
  realmLabel,
  shopCatalog,
  shopPrice,
  statEffectLines,
  streetRole,
  UPGRADES,
  weaponIdealDps,
  WEAPONS,
  type ArmorId,
  type CombatFxEvent,
  type DayPhase,
  type ServerMessage,
  type UnitPublic,
  type UnitStats,
  type UpgradeId,
  type WeaponId,
  type WorldSnapshot,
} from "@loose-cannon/shared";
import { music, sfx, type SoundOptions } from "./audio.js";
import { goonBackstory } from "./backstory.js";
import { createRecruitBook } from "./recruits";
import { voice } from "./voice.js";
import { createRadio } from "./radio";
import { statBonus, upgradeTier } from "./avatar.js";
import "./auto-upgrade.css";
import { wardrobe } from "./styleCatalog";
import { createBossStyle, savedLook, storeLook } from "./bossStyle";
import { renderSuite } from "./suite";
import { renderEncounter } from "./clubEncounter";
import { unitFaceUrl } from "./crewPortraits.js";
import {
  ARMOR_BAR_ORDER,
  armorIconDataUrl,
  WEAPON_BAR_ORDER,
  weaponIconDataUrl,
} from "./icons.js";
import { GameSocket } from "./net.js";
import { syncCrewModelPreview } from "./crewModelPreview";
import { decorateContractOffer, renderContractStatus, resetContractFilters, missionStage, missionTake } from "./contracts";
import { WorldView } from "./worldView.js";
import { renderCityMap } from "./cityMap";
import { wheelZoom } from "./zoom";
import { createRex } from "./rex";
import { createOrders, renderTrades } from "./orders";
import "./street.css";
import "./glass.css";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const loginEl = $("login");
const gameEl = $("game");
const rex = createRex(action => {
  pendingInteract = null;
  keys.up = keys.down = keys.left = keys.right = false;
  clearSteer();
  sfx.play("ui");
  socket?.send({ type: "shootout", action });
});
const nameInput = $("nameInput") as HTMLInputElement;
const crewOrders = createOrders(msg => {
  if (msg.type === "jobBoard.call") {
    pendingInteract = null;
    keys.up = keys.down = keys.left = keys.right = false;
    clearSteer();
    if (isMobileLayout()) setCrewCollapsed(true);
  }
  socket?.send(msg);
}, () => sfx.play("ui"));
const realmInput = $("realmInput") as HTMLInputElement;
const joinBtn = $("joinBtn");
const loginError = $("loginError");
const disconnected = $<HTMLDialogElement>("disconnected");
disconnected.addEventListener("cancel", e => e.preventDefault());
$("returnToTitle").addEventListener("click", () => {
  const url = new URL(location.href);
  if (myRealmInput) url.searchParams.set("realm", myRealmInput);
  else url.searchParams.delete("realm");
  url.searchParams.delete("name"); // Use the saved display name, including in-game renames.
  location.replace(url);
});
const realmHudLabel = $("realmHudLabel");
const realmInviteBtn = $("realmInviteBtn");
const partyHud = document.getElementById("partyHud") as HTMLElement | null;
const partyHudToggle = document.getElementById("partyHudToggle") as HTMLButtonElement | null;
const partyHudLabel = document.getElementById("partyHudLabel") as HTMLElement | null;
const partyHudBody = document.getElementById("partyHudBody") as HTMLElement | null;
const partyInviteBanner = document.getElementById("partyInviteBanner") as HTMLElement | null;
const partyRoster = document.getElementById("partyRoster") as HTMLElement | null;
const partyLeaveBtn = document.getElementById("partyLeaveBtn") as HTMLButtonElement | null;
const partyPresence = document.getElementById("partyPresence") as HTMLElement | null;
const settingsBtnDesktop = document.getElementById("settingsBtnDesktop") as HTMLButtonElement | null;
const mobSettings = document.getElementById("mobSettings") as HTMLButtonElement | null;
const settingsModal = $("settingsModal");
const settingsClose = $("settingsClose");
const settingsNameInput = $("settingsNameInput") as HTMLInputElement;
const settingsRenameBtn = $("settingsRenameBtn");
const solidPanels = $<HTMLInputElement>("solidPanels");
const solidKey = "lc_solid_panels";
const reduceGlass = matchMedia("(prefers-reduced-transparency: reduce), (prefers-contrast: more)");
const glassLevel=$<HTMLInputElement>("glassLevel");
const glassPercent=$("glassPercent");
const glassKey="lc_glass_transparency";
let solidPreference = false;
try { glassLevel.value=localStorage.getItem(glassKey)??"45"; } catch { /* Session only. */ }
try { solidPreference = localStorage.getItem(solidKey) === "1"; } catch { /* Private session. */ }
function updatePanels(): void {
  solidPanels.disabled = reduceGlass.matches;
  solidPanels.checked = reduceGlass.matches || solidPreference;
  document.documentElement.classList.toggle("solid-panels", solidPanels.checked);
  glassLevel.disabled=solidPanels.checked;
  glassPercent.textContent=(solidPanels.checked?"0":glassLevel.value)+"%";
  document.documentElement.style.setProperty("--glass-opacity",String(1-glassLevel.valueAsNumber/100));
}
updatePanels();
reduceGlass.addEventListener("change", updatePanels);
glassLevel.addEventListener("input",updatePanels);
glassLevel.addEventListener("change",()=>{
  try { localStorage.setItem(glassKey,glassLevel.value); } catch { /* Session only. */ }
});
solidPanels.addEventListener("change", () => {
  solidPreference = solidPanels.checked;
  try { localStorage.setItem(solidKey, solidPreference ? "1" : "0"); } catch { /* Keep the session setting. */ }
  updatePanels();
});
const settingsMusic = $("settingsMusic") as HTMLInputElement;
const settingsSfx = $("settingsSfx") as HTMLInputElement;
const settingsVoice = $("settingsVoice") as HTMLInputElement;
const settingsRealmLabel = $("settingsRealmLabel");
const settingsInviteBtn = $("settingsInviteBtn");
const settingsHowToBtn = $("settingsHowToBtn");
const settingsFullscreenBtn = document.getElementById(
  "settingsFullscreenBtn",
) as HTMLButtonElement | null;
const loginFullscreenBtn = document.getElementById(
  "loginFullscreenBtn",
) as HTMLButtonElement | null;
const canvas = $("canvas") as HTMLCanvasElement;
const posseList = $("posseList");
const cashRep = $("cashRep");
const gearEditor = $("gearEditor");
const autoUpgradeButtons = [$<HTMLButtonElement>("fieldAutoUpgrade"), $<HTMLButtonElement>("crewAutoUpgrade")];
const statsView = $("statsView");
const weaponBar = $("weaponBar");
const armorBar = $("armorBar");
const weaponDetail = $("weaponDetail");
const armorDetail = $("armorDetail");
const openFullEditor = $("openFullEditor");
const crewEditorModal = $("crewEditorModal");
const crewEditorClose = $("crewEditorClose");
const crewEditorRoster = $("crewEditorRoster");
const crewEditorProfile = $("crewEditorProfile");
const crewEditorModel = $("crewEditorModel");
const recruits = createRecruitBook(() => snap, id => {
  pendingInteract = null;
  keys.up = keys.down = keys.left = keys.right = false;
  clearSteer();
  socket.send({ type: "posse.sign", recruit: id });
});
const crewWeaponBar = $("crewWeaponBar");
const crewArmorBar = $("crewArmorBar");
const crewWeaponDetail = $("crewWeaponDetail");
const crewArmorDetail = $("crewArmorDetail");
const crewEditorStats = $("crewEditorStats");
const goonProfileModal = $("goonProfileModal");
const goonProfileClose = $("goonProfileClose");
const goonProfileBody = $("goonProfileBody");
const goonProfileSelect = $("goonProfileSelect");
const goonProfileLoadout = $("goonProfileLoadout");
const eventLog = $("eventLog");
const chatLog = $("chatLog");
const chatForm = $("chatForm") as HTMLFormElement;
const chatInput = $("chatInput") as HTMLInputElement;
const objective = $("objective");
const actionBanner = $("actionBanner");
const actionStatus = $("actionStatus");
const actionDetail = $("actionDetail");
const interiorPlace = document.getElementById("interiorPlace") as HTMLElement | null;
const interiorPlaceName = document.getElementById("interiorPlaceName") as HTMLElement | null;
const dialogueModal = $("dialogueModal");
const dlgName = $("dlgName");
const dlgText = $("dlgText");
const dlgChoices = $("dlgChoices");
const dlgClose = $("dlgClose");
const dlgPortraitWrap = $("dlgPortraitWrap");
const dlgPortrait = $("dlgPortrait") as HTMLImageElement;
const dlgProfileMeta = $("dlgProfileMeta");
const dlgProfileRole = $("dlgProfileRole");
const dlgProfileStage = $("dlgProfileStage");
const dlgProfileHeader = $("dlgProfileHeader");

function dancerProfileUrl(key: string, stage: number): string {
  if(DECK_ACTS.some(a=>a.key===key))return `/art/club/show/portrait-${key}-0.webp`;
  const k = DANCERS.find(d=>d.key===key)?.key ?? "a";
  const s = Math.max(0, Math.min(2, Math.floor(stage)));
  return k==="d" || k==="e" ? `/art/club/show/portrait-${k}-${s}.webp`
    : `/art/club/profiles/portrait-${k}-${s}.jpg`;
}

function dialoguePortraitUrl(
  npcId: string,
  npcName: string,
  gender?: string | null,
  opts?: { dancerKey?: string; revealStage?: number },
): string {
  if(npcId===MARLOWE.id)return "/art/marlowe-profile.webp";
  if (opts?.dancerKey) {
    return dancerProfileUrl(opts.dancerKey, opts.revealStage ?? 0);
  }
  const actor = snap?.units.find(u => u.id === npcId);
  return unitFaceUrl(actor ?? {id:npcId, name:npcName, gender:gender === "female" ? "female" : "male"});
}

const DANCER_STAGE_LABELS = [
  "Opening number · Satin",
  "Second set · Fringe",
  "Finale · Diamonds",
] as const;
const shopModal = $("shopModal");
const shopTitle = $("shopTitle");
const shopLogo = $("shopLogo");
const shopTagline = $("shopTagline");
const shopCols = $("shopCols");
const shopWeaponsCol = $("shopWeaponsCol");
const shopArmorCol = $("shopArmorCol");
const shopUpgradesCol = $("shopUpgradesCol");
const shopUnitName = $("shopUnitName");
const shopCash = $("shopCash");
const shopWeapons = $("shopWeapons");
const shopArmor = $("shopArmor");
const shopUpgrades = $("shopUpgrades");
const shopBuyerRow = $("shopBuyerRow");
const shopClose = $("shopClose");
const stashModal = $("stashModal");
const stashPocketCash = $("stashPocketCash");
const stashCashAmt = $("stashCashAmt");
const stashUnitName = $("stashUnitName");
const stashUnitRow = $("stashUnitRow");
const stashCarried = $("stashCarried");
const stashStored = $("stashStored");
const stashClose = $("stashClose");
const stashDepositAllCash = $("stashDepositAllCash");
const stashDepositHalfCash = $("stashDepositHalfCash");
const stashWithdrawAllCash = $("stashWithdrawAllCash");
const stashWithdrawHalfCash = $("stashWithdrawHalfCash");
const stashDepositLoadout = $("stashDepositLoadout");
const stashRiskBanner = $("stashRiskBanner");
const jobBoardModal = $("jobBoardModal");
const jobBoardTitle = $("jobBoardTitle");
const jobBoardOffers = $("jobBoardOffers");
const jobBoardClose = $("jobBoardClose");
const missionHud = $("missionHud");
const missionHudTitle = $("missionHudTitle");
const missionHudObjectives = $("missionHudObjectives");
const missionHudProgress = $("missionHudProgress");
const missionHudBar = $("missionHudBar");
const missionAbandon = $("missionAbandon");
const tutorialHud = $("tutorialHud");
const tutorialStepNum = $("tutorialStepNum");
const tutorialTitle = $("tutorialTitle");
const tutorialBody = $("tutorialBody");
const tutorialHint = $("tutorialHint");
const tutorialSkip = $("tutorialSkip");
const confirmModal = $("confirmModal");
const confirmKicker = $("confirmKicker");
const confirmTitle = $("confirmTitle");
const confirmBody = $("confirmBody");
const confirmCancel = $("confirmCancel");
const confirmOk = $("confirmOk");
const minimapBtn = $("minimap");
const districtMapModal = $("districtMapModal");
const districtMapClose = $("districtMapClose");
const memorialModal = $("memorialModal");
const memorialClose = $("memorialClose");
const memorialCount = $("memorialCount");
const memorialList = $("memorialList");
const respawnOverlay = $("respawnOverlay");
const respawnCount = $("respawnCount");
const notifyToasts = $("notifyToasts");
const mobileControls = document.getElementById("mobileControls") as HTMLElement | null;
const mobMode = document.getElementById("mobMode") as HTMLButtonElement | null;
const mobModeLab = document.getElementById("mobModeLab");
const mobJoystick = document.getElementById("mobJoystick") as HTMLElement | null;
const mobJoyKnob = document.getElementById("mobJoyKnob") as HTMLElement | null;

const possePanel = $("possePanel");
const possePanelToggle = $<HTMLButtonElement>("possePanelToggle");
const chatBox = document.getElementById("chatBox") as HTMLElement | null;
const chatToggle = document.getElementById("chatToggle") as HTMLButtonElement | null;
const mobChat = document.getElementById("mobChat") as HTMLButtonElement | null;
const radio = createRadio(() => {
  chatInput.blur();
  setPartyPanelOpen(false);
  setChatCollapsed(false);
});

let snap: WorldSnapshot | null = null;
let myName = "";
/** Realm string sent at auth (raw input; server normalizes) */
let myRealmInput = "";
/** Confirmed realm from auth.ok / snapshot */
let myRealmId = DEFAULT_REALM_ID;
let view: WorldView;
let socket: GameSocket;
let chatFocused = false;

/** Keyboard movement state */
const keys = {
  up: false,
  down: false,
  left: false,
  right: false,
};
/** Throttle continuous steer packets only — first press is always immediate */
let lastKeyMoveSent = 0;
let keyMoving = false;
const DIR_RESEND_MS = 50;

/** After click-to-interact: walk here then send intent.interact (optional NPC target) */
let pendingInteract: { x: number; y: number; targetUnitId?: string; exit?: boolean; propId?: string } | null = null;

/**
 * Mobile mode toggle:
 *  false = Use (tap move / talk / doors)
 *  true  = Attack (every tap fires / attack-moves)
 */
let mobileAttackMode = false;
/** Canvas one-finger gesture (tap only — move uses dedicated joystick) */
let touchStart: {
  x: number;
  y: number;
  t: number;
  id: number;
  cancelled: boolean;
} | null = null;
/** Two-finger pinch zoom */
let pinchStartDist = 0;
let pinchStartZoom = 1;
/** Fat-finger tolerance — slightly larger than desktop click */
const TAP_SLOP_PX = 22;
/** Dedicated on-screen joystick state */
let joyPointerId: number | null = null;
let joyActive = false;
/** World-space unit vector while stick is held (0,0 = dead zone / released) */
let joyWorldDx = 0;
let joyWorldDy = 0;
const JOY_MAX_PX = 52;
/** Event log pinned open (tap on mobile / click desktop) */
let eventLogPinned = false;

function isCoarsePointer(): boolean {
  return window.matchMedia("(pointer: coarse), (max-width: 900px)").matches;
}

function isMobileLayout(): boolean {
  return window.matchMedia("(max-width: 900px)").matches;
}

function setChatCollapsed(collapsed: boolean): void {
  if (!chatBox) return;
  if (collapsed) {
    radio.close();
    chatInput.blur();
  }
  chatBox.classList.toggle("collapsed", collapsed);
  const action = collapsed ? "Open chat" : "Hide chat";
  if (chatToggle) {
    chatToggle.querySelector("span")!.textContent = collapsed ? "Chat" : "Hide chat";
    chatToggle.title = collapsed ? "Open chat (Enter)" : action;
    chatToggle.setAttribute("aria-label", action);
    chatToggle.setAttribute("aria-expanded", String(!collapsed));
  }
  if (mobChat) {
    mobChat.classList.toggle("active", !collapsed);
    mobChat.setAttribute("aria-label", collapsed ? "Open chat and pirate radio" : action);
    mobChat.setAttribute("aria-expanded", String(!collapsed));
    const lab = mobChat.querySelector(".mob-lab");
    if (lab) lab.textContent = collapsed ? "Chat/FM" : "Hide";
  }
  if (!collapsed) chatLog.scrollTop = chatLog.scrollHeight;
}

function focusChat(): void {
  radio.close();
  if (chatBox?.classList.contains("collapsed")) setChatCollapsed(false);
  chatInput.focus();
}

function toggleChat(): void {
  if (!chatBox?.classList.contains("collapsed")) setChatCollapsed(true);
  // Let phone users choose FM or Party without bringing up the keyboard.
  else if (isMobileLayout()) setChatCollapsed(false);
  else focusChat();
}

function setMobileAttackMode(on: boolean): void {
  mobileAttackMode = on;
  document.body.classList.toggle("mobile-attack", on);
  if (mobMode) {
    mobMode.setAttribute("aria-pressed", on ? "true" : "false");
    mobMode.classList.toggle("attack-on", on);
    mobMode.classList.toggle("active", on);
  }
  if (mobModeLab) mobModeLab.textContent = on ? "Attack" : "Use";
}

function resetJoyKnob(): void {
  if (mobJoyKnob) mobJoyKnob.style.transform = "translate(0px, 0px)";
  mobJoystick?.classList.remove("active");
}

/** Screen-space stick offset → world unit vector (same iso map as WASD). */
function screenStickToWorld(sx: number, sy: number): { dx: number; dy: number } {
  // Screen up (−sy) → decrease world x+y; right (+sx) → increase x, decrease y
  const worldDx = sx + sy;
  const worldDy = sy - sx;
  const n = Math.hypot(worldDx, worldDy) || 1;
  return { dx: worldDx / n, dy: worldDy / n };
}

function stopJoyMove(): void {
  joyActive = false;
  joyPointerId = null;
  joyWorldDx = 0;
  joyWorldDy = 0;
  resetJoyKnob();
  view?.clearLocalPrediction();
  if (keyMoving) {
    keyMoving = false;
    socket?.send({ type: "intent.dir", dx: 0, dy: 0 });
    socket?.send({ type: "intent.stop" });
  } else {
    socket?.send({ type: "intent.dir", dx: 0, dy: 0 });
  }
}

function bindMobileJoystick(): void {
  if (!mobJoystick) return;
  const base = mobJoystick.querySelector(".mob-joy-base") as HTMLElement | null;
  if (!base) return;

  const updateFromClient = (clientX: number, clientY: number) => {
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const len = Math.hypot(dx, dy);
    const maxR = Math.min(JOY_MAX_PX, rect.width * 0.38);
    if (len > maxR && len > 0.001) {
      dx = (dx / len) * maxR;
      dy = (dy / len) * maxR;
    }
    if (mobJoyKnob) mobJoyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    mobJoystick.classList.add("active");

    // Dead zone — hold finger at center = stop walking (but keep stick captured)
    if (len < 10) {
      joyWorldDx = 0;
      joyWorldDy = 0;
      return;
    }

    // Store direction; continuous resend + prediction happen in applyKeyboardSteer rAF loop
    const nx = dx / maxR;
    const ny = dy / maxR;
    const w = screenStickToWorld(nx, ny);
    joyWorldDx = w.dx;
    joyWorldDy = w.dy;
    pendingInteract = null;
    // Immediate first packet so response feels snappy (loop keeps it alive)
    applySteerVector(w.dx, w.dy, true);
  };

  const onDown = (e: PointerEvent) => {
    if (joyPointerId != null) return;
    e.preventDefault();
    e.stopPropagation();
    joyPointerId = e.pointerId;
    joyActive = true;
    try {
      base.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    updateFromClient(e.clientX, e.clientY);
  };
  const onMove = (e: PointerEvent) => {
    if (!joyActive || e.pointerId !== joyPointerId) return;
    e.preventDefault();
    updateFromClient(e.clientX, e.clientY);
  };
  const onUp = (e: PointerEvent) => {
    if (e.pointerId !== joyPointerId) return;
    e.preventDefault();
    stopJoyMove();
  };

  base.addEventListener("pointerdown", onDown);
  base.addEventListener("pointermove", onMove);
  base.addEventListener("pointerup", onUp);
  base.addEventListener("pointercancel", onUp);
  // Don't stop on lostpointercapture alone if still "active" with pointer —
  // some browsers fire it spuriously; pointerup/cancel is authoritative.
}

/** Fullscreen helpers (splash + settings). */
function isFullscreenActive(): boolean {
  const doc = document as Document & {
    webkitFullscreenElement?: Element | null;
  };
  return !!(document.fullscreenElement || doc.webkitFullscreenElement);
}

function syncFullscreenButtons(): void {
  const on = isFullscreenActive();
  const label = on ? "Exit Fullscreen" : "Fullscreen";
  const settingsLabel = on ? "EXIT FULLSCREEN" : "ENTER FULLSCREEN";
  if (loginFullscreenBtn) {
    loginFullscreenBtn.textContent = label;
    loginFullscreenBtn.setAttribute("aria-pressed", on ? "true" : "false");
  }
  if (settingsFullscreenBtn) {
    settingsFullscreenBtn.textContent = settingsLabel;
    settingsFullscreenBtn.setAttribute("aria-pressed", on ? "true" : "false");
  }
}

async function toggleFullscreen(): Promise<void> {
  const el = document.documentElement as HTMLElement & {
    webkitRequestFullscreen?: () => void;
  };
  const doc = document as Document & {
    webkitExitFullscreen?: () => void;
    webkitFullscreenElement?: Element | null;
  };
  try {
    if (isFullscreenActive()) {
      if (document.exitFullscreen) await document.exitFullscreen();
      else doc.webkitExitFullscreen?.();
    } else {
      if (el.requestFullscreen) await el.requestFullscreen();
      else el.webkitRequestFullscreen?.();
    }
  } catch {
    // iOS Safari: prefer install / Add to Home Screen for true fullscreen
    pushEvent("Fullscreen blocked — install the app or use Add to Home Screen.");
  }
  // fullscreenchange may lag; sync after a tick too
  window.setTimeout(syncFullscreenButtons, 80);
  syncFullscreenButtons();
}

function registerServiceWorker(): void {
  if (!("serviceWorker" in navigator)) return;
  // Only secure contexts (localhost / https)
  if (!window.isSecureContext) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      /* ignore — optional installability */
    });
  });
}

function fireAttackAtClient(clientX: number, clientY: number): void {
  if (!snap || !socket || !view) return;
  if (snap.you.respawnIn != null && snap.you.respawnIn > 0) return;
  if (snap.dialogue || snap.shop || snap.stash || snap.jobBoard) return;
  pendingInteract = null;
  const w = view.screenToWorld(clientX, clientY);
  const picked = view.pickRival(clientX, clientY);
  let best: { id: string; d: number } | null = null;
  for (const u of snap.units) {
    if (!u.alive || u.incapacitated || u.posseId === snap.you.posseId ||
        snap.party?.members.some(m => m.posseId === u.posseId)) continue;
    if (u.id === picked) { best = { id: u.id, d: 0 }; break; }
    const d = Math.hypot(u.x - w.x, u.y - w.y);
    if (d < 3.2 && (!best || d < best.d)) best = { id: u.id, d };
  }
  const s = snap;
  const shooter =
    s.units.find((u) => u.id === s.you.selectedUnitId) ??
    s.units.find((u) => u.posseId === s.you.posseId && u.alive);
  const from = shooter ?? view.leaderWorldPos();
  const weapon = (shooter?.weapon ?? "pistol") as WeaponId;
  if (best) {
    const tgt = s.units.find((u) => u.id === best!.id);
    if (from && tgt) {
      view.playLocalShot(from.x, from.y, tgt.x, tgt.y, weapon);
      weaponFireSfx(weapon);
    }
    socket.send({ type: "intent.fire", targetId: best.id });
  } else {
    if (from) {
      view.playLocalShot(from.x, from.y, w.x, w.y, weapon);
      weaponFireSfx(weapon);
    }
    socket.send({ type: "intent.fire", x: w.x, y: w.y });
  }
  // Stay in attack mode — user toggles off when done
}

function handlePrimaryPointer(clientX: number, clientY: number, asAttack: boolean): void {
  const s = snap;
  if (!s || !socket?.connected || !view) return;
  if (s.you.respawnIn != null && s.you.respawnIn > 0) return;
  // Shop stays modal; dialogue allows retargeting another NPC (Vince → Rita)
  if (s.shop) return;

  if (asAttack || mobileAttackMode) {
    if (s.dialogue) return;
    fireAttackAtClient(clientX, clientY);
    return;
  }

  const rival = !s.you.inSafeZone && !s.dialogue && view.pickRival(clientX, clientY);
  if (rival && s.units.some(u => u.id === rival && (u.kind === "ai_boss" || u.kind === "ai_goon"))) {
    fireAttackAtClient(clientX, clientY);
    return;
  }

  // Indoors: check EXIT before units — posse tags/sprites were eating door clicks
  if (s.you.insideBuildingId && !s.dialogue) {
    const exitB = view.pickBuilding(clientX, clientY);
    if (exitB) {
      const ex = exitB.exitX ?? exitB.doorX;
      const ey = exitB.exitY ?? exitB.doorY;
      clickInteractAt(ex + 0.5, ey + 0.5, undefined, true);
      return;
    }
  }

  // A precise outdoor door tap wins over the nearby crew's generous touch hitbox.
  if (!s.you.insideBuildingId && !s.dialogue) {
    if (rex.available && view.pickRex(clientX, clientY)) {
      rex.show();
      return;
    }
    const stop = view.pickStoryStop(clientX, clientY);
    if (stop) {
      clickInteractAt(stop.x, stop.y, undefined, false, stop.id);
      return;
    }
    const door = view.pickBuilding(clientX, clientY);
    const point = view.screenToWorld(clientX, clientY);
    if (door && (door.id===DAYDREAM.id || Math.hypot(point.x - door.doorX - 0.5, point.y - door.doorY - 0.5) < 1)) {
      clickInteractAt(door.doorX + 0.5, door.doorY + 0.5);
      return;
    }
    const preciseProp = view.pickProp(clientX, clientY, .84);
    if (preciseProp) {
      clickInteractAt(preciseProp.x, preciseProp.y, undefined, false, preciseProp.id);
      return;
    }
    const car = view.pickTraffic(clientX, clientY);
    if (car) {
      fireInteract(undefined, false, car.id);
      return;
    }
  }

  const station = view.pickStation(clientX,clientY);
  if (station && !s.dialogue) {
    clickInteractAt(station.x,station.y,undefined,false,station.id);
    return;
  }

  // Indoors: slightly larger pick so counters/bar NPCs are easy to talk to
  const pickR = s.you.insideBuildingId ? 2.15 : 1.75;
  const unitId = view.pickUnit(clientX, clientY, pickR);
  if (unitId) {
    const u = s.units.find((x) => x.id === unitId);
    if (u && u.posseId === s.you.posseId) {
      if (s.dialogue) return;
      pendingInteract = null;
      socket.send({ type: "intent.select", unitId });
      return;
    }
    if (u && u.kind === "npc") {
      // Closing an open chat first so click-to-Rita isn't swallowed by the modal
      if (s.dialogue) {
        socket.send({ type: "dialogue.close" });
      }
      // Walk up and open chat / profile (dancers include tip options).
      // Pass unit id so server talks to Rita even when Vince is slightly nearer.
      clickInteractAt(u.x, u.y, u.id);
      return;
    }
    if (u && u.posseId !== s.you.posseId) {
      // Mobile: only shoot when Attack mode is on
      if (isCoarsePointer() && mobileAttackMode) {
        fireAttackAtClient(clientX, clientY);
      }
      return;
    }
  }

  if (s.dialogue) return;

  const building = view.pickBuilding(clientX, clientY);
  if (building) {
    // Outdoor enter door
    clickInteractAt(building.doorX + 0.5, building.doorY + 0.5);
    return;
  }

  const prop = view.pickProp(clientX, clientY);
  if (prop) {
    clickInteractAt(prop.x, prop.y, undefined, false, prop.id);
    return;
  }

  pendingInteract = null;
  keys.up = keys.down = keys.left = keys.right = false;
  if (keyMoving) {
    keyMoving = false;
    socket.send({ type: "intent.dir", dx: 0, dy: 0 });
  }
  const w = view.screenToWorld(clientX, clientY);
  view.predictClickMove(w.x, w.y);
  socket.send({ type: "intent.move", x: w.x, y: w.y });
}

const EVENT_LINE_FADE_MS = 12000;
const EVENT_PANEL_IDLE_MS = 10000;
const EVENT_LOG_MAX_LINES = 10;
let eventPanelFadeTimer: number | null = null;

function classifyEventLine(text: string): string {
  const t = text.toLowerCase();
  if (
    t.includes("hit ") ||
    t.includes("miss") ||
    t.includes("kill") ||
    t.includes("down") ||
    t.includes("wipe") ||
    t.includes("shot") ||
    t.includes("brick") ||
    t.includes("blocked") ||
    t.includes("aggro") ||
    t.includes("attack mode")
  ) {
    return "combat";
  }
  if (
    t.includes("contract") ||
    t.includes("job ") ||
    t.includes("mission") ||
    t.includes("extract") ||
    t.includes("objective") ||
    t.includes("tutorial")
  ) {
    return "mission";
  }
  if (
    t.includes("$") ||
    t.includes("cash") ||
    t.includes("loot") ||
    t.includes("bought") ||
    t.includes("paid") ||
    t.includes("liberated") ||
    t.includes("shook") ||
    t.includes("rep")
  ) {
    return "cash";
  }
  if (t.includes("entered") || t.includes("left ") || t.includes("door") || t.includes("exit")) {
    return "door";
  }
  if (
    t.includes("disconnect") ||
    t.includes("connect") ||
    t.includes("realm") ||
    t.includes("invite") ||
    t.includes("party")
  ) {
    return "system";
  }
  return "info";
}

function setEventLogPinned(pinned: boolean): void {
  eventLogPinned = pinned;
  eventLog.classList.toggle("pinned", pinned);
  if (pinned) {
    eventLog.classList.add("visible");
    eventLog.classList.remove("faded");
    if (eventPanelFadeTimer != null) {
      window.clearTimeout(eventPanelFadeTimer);
      eventPanelFadeTimer = null;
    }
  } else {
    bumpEventLogVisible();
  }
}

function bumpEventLogVisible(): void {
  if (eventLogPinned) {
    eventLog.classList.add("visible");
    eventLog.classList.remove("faded");
    return;
  }
  eventLog.classList.add("visible");
  eventLog.classList.remove("faded");
  if (eventPanelFadeTimer != null) window.clearTimeout(eventPanelFadeTimer);
  eventPanelFadeTimer = window.setTimeout(() => {
    if (eventLogPinned) return;
    if (!eventLog.matches(":hover")) {
      eventLog.classList.add("faded");
      eventLog.classList.remove("visible");
    }
  }, EVENT_PANEL_IDLE_MS);
}

function pushEvent(text: string): void {
  const d = document.createElement("div");
  d.textContent = text;
  const kind = classifyEventLine(text);
  d.className = `event-line kind-${kind}`;
  d.setAttribute("data-kind", kind);
  eventLog.appendChild(d);
  while (eventLog.children.length > EVENT_LOG_MAX_LINES) {
    eventLog.removeChild(eventLog.firstChild!);
  }
  // Keep newest lines in view when overflowing
  eventLog.scrollTop = eventLog.scrollHeight;
  bumpEventLogVisible();
  window.setTimeout(() => {
    d.classList.add("fade-out");
    window.setTimeout(() => d.remove(), 600);
  }, EVENT_LINE_FADE_MS);

  // Heuristic SFX from non-combat log lines (combat audio comes from fx events)
  const t = text.toLowerCase();
  if (t.includes("bought") || t.includes("equip")) sfx.play("buy");
  else if (t.includes("dumpster") || t.includes("crate")) sfx.play("dumpster");
  else if (t.includes("shook") || t.includes("liberated") || t.includes("$")) sfx.play("cash");
  else if (t.includes("entered") || t.includes("left ")) sfx.play("door");
  else if (t.includes("stitch") || t.includes("coach") || t.includes("blessed")) sfx.play("ui");
  // hit/miss/death handled by combat FX to avoid double-playing with VFX path
}

/** How long combat/loot toasts stay readable (ms). Long enough to read mid-fight. */
function notifyHoldMs(kind: string, upgrade = false): number {
  if (kind === "killed") return 11000;
  if (kind === "downed") return 8000;
  if (kind === "loot") return upgrade ? 9000 : 7000;
  if (kind === "mission") return 7500;
  return 4500;
}

function showNotify(msg: Extract<ServerMessage, { type: "notify" }>): void {
  sfx.unlock();
  const el = document.createElement("div");
  el.className = "notify-toast";
  let holdMs = notifyHoldMs(msg.kind);

  if (msg.kind === "loot") {
    const hasUpgrade = msg.upgrades.some((u) => u.upgrade);
    holdMs = notifyHoldMs("loot", hasUpgrade);
    el.classList.add(hasUpgrade ? "loot-upgrade" : "loot");
    if (hasUpgrade) sfx.play("lootFanfare", { force: true });
    else sfx.play("cash", { force: true });
    const upgradeHtml = msg.upgrades
      .filter((u) => u.upgrade)
      .map(
        (u) =>
          `<div class="nt-upgrade"><span class="tag">NEW BEST</span><span class="name">${escapeHtml(u.name)}</span></div>`,
      )
      .join("");
    const other =
      msg.otherItems.length > 0
        ? `<p class="nt-other">Also looted: ${msg.otherItems.map(escapeHtml).join(", ")}</p>`
        : "";
    el.innerHTML = `
      <div class="nt-kicker">${hasUpgrade ? "CREW UPGRADE" : "SPOILS OF WAR"}</div>
      <div class="nt-title">${escapeHtml(msg.title)}</div>
      <p class="nt-sub">${escapeHtml(msg.subtitle ?? `Wiped ${msg.victimName}`)}</p>
      ${msg.cash > 0 ? `<span class="nt-cash">+$${msg.cash}</span>` : ""}
      ${upgradeHtml ? `<div class="nt-upgrades">${upgradeHtml}</div>` : ""}
      ${other}
    `;
    if ((hasUpgrade || msg.otherItems.length) && (msg.autoEquipped != null || snap?.you.autoUpgrade === false)) {
      const result = document.createElement("p");
      result.className = "nt-equipped";
      if (msg.autoEquipped == null) result.textContent = "Auto-upgrade off · Choose gear in Edit Crew.";
      else if (!msg.autoEquipped) result.textContent = "Auto-upgrade on · No gear changed.";
      else result.textContent = `Auto-equipped better gear for ${msg.autoEquipped} crew member${msg.autoEquipped === 1 ? "" : "s"}.`;
      el.append(result);
    }
  } else if (msg.kind === "killed") {
    el.classList.add("killed");
    sfx.play("playerDeath", { force: true });
    el.innerHTML = `
      <div class="nt-kicker">WIPED</div>
      <div class="nt-title">${escapeHtml(msg.title)}</div>
      <p class="nt-sub">${escapeHtml(msg.body)}</p>
    `;
  } else if (msg.kind === "downed") {
    el.classList.add("downed");
    sfx.play("hurt", { force: true });
    el.innerHTML = `
      <div class="nt-kicker">CRITICAL</div>
      <div class="nt-title">${escapeHtml(msg.title)}</div>
      <p class="nt-sub">${escapeHtml(msg.body)}</p>
    `;
  } else if (msg.kind === "mission") {
    el.classList.add("mission");
    const outcome = msg.outcome;
    notifyToasts.querySelector(".mission-brief")?.remove();
    if (outcome === "complete") {
      el.classList.add("mission-complete");
      sfx.play("payday", { force: true });
    } else if (outcome === "failed") {
      el.classList.add("mission-failed");
      sfx.play("jobFail", { force: true });
    } else {
      if (outcome === "brief") el.classList.add("mission-brief");
      sfx.play("cash", { force: true });
    }
    const kicker =
      outcome === "complete" ? "PAYDAY" : outcome === "failed" ? "JOB FAILED" : "CONTRACT";
    const pay =
      msg.cash != null || msg.rep != null
        ? `<span class="nt-cash">${msg.cash != null ? `$${msg.cash}` : ""}${
            msg.cash != null && msg.rep != null ? " · " : ""
          }${msg.rep != null ? `+${msg.rep} rep` : ""}</span>`
        : "";
    el.innerHTML = `
      <div class="nt-kicker">${kicker}</div>
      <div class="nt-title">${escapeHtml(msg.title)}</div>
      <p class="nt-sub">${escapeHtml(msg.body)}</p>
      ${pay}
    `;
  }

  // CSS fade starts just before DOM removal (hold − fade duration)
  const fadeMs = 500;
  const fadeDelaySec = Math.max(0.5, (holdMs - fadeMs) / 1000);
  el.style.setProperty("--toast-hold", `${fadeDelaySec}s`);
  el.style.animation = `toast-in 0.35s ease-out, toast-out 0.5s ease-in ${fadeDelaySec}s forwards`;

  notifyToasts.appendChild(el);
  window.setTimeout(() => el.remove(), holdMs);
  // Keep more history so a wipe toast is not immediately pushed off by loot spam
  while (notifyToasts.children.length > 6) notifyToasts.firstChild?.remove();
}

function pushChat(from: string, text: string, system?: boolean): void {
  const d = document.createElement("div");
  if (system) {
    d.className = "sys";
    d.textContent = text;
  } else {
    const isParty = text.startsWith("[P] ");
    const body = isParty ? text.slice(4) : text;
    d.className = isParty ? "chat-line party-chat" : "chat-line";
    d.innerHTML = `<span class="chat-from ${from === myName ? "me" : ""}">${escapeHtml(from)}${isParty ? " [P]" : ""}:</span> ${escapeHtml(body)}`;
  }
  chatLog.appendChild(d);
  chatLog.scrollTop = chatLog.scrollHeight;
  while (chatLog.children.length > 50) chatLog.removeChild(chatLog.firstChild!);
}

let partyPanelOpen = false;
let lastPartyInviteKey = "";

function setPartyPanelOpen(open: boolean): void {
  partyPanelOpen = open;
  partyHud?.classList.toggle("open", open);
  partyHudBody?.classList.toggle("hidden", !open);
  partyHudToggle?.setAttribute("aria-expanded", open ? "true" : "false");
}

function renderPartyHud(): void {
  if (!snap || !partyHudLabel) return;
  const party = snap.party;
  const invite = snap.partyInvite;
  const presence = snap.presence ?? [];

  if (party && party.members.length > 0) {
    partyHudLabel.textContent = `PARTY · ${party.members.length}`;
  } else if (invite) {
    partyHudLabel.textContent = "PARTY · INVITE";
  } else {
    partyHudLabel.textContent = "PARTY · SOLO";
  }

  // Show a new invite once, without taking keyboard focus.
  if (invite) {
    const key = `${invite.partyId}:${invite.fromPosseId}`;
    if (key !== lastPartyInviteKey) {
      lastPartyInviteKey = key;
      radio.close();
      setPartyPanelOpen(true);
      if (chatBox?.classList.contains("collapsed")) setChatCollapsed(false);
    }
  } else {
    lastPartyInviteKey = "";
  }

  if (partyInviteBanner) {
    if (invite) {
      partyInviteBanner.classList.remove("hidden");
      partyInviteBanner.innerHTML = `
        <div><strong>${escapeHtml(invite.fromName)}</strong> invited you.</div>
        <div class="party-invite-actions">
          <button type="button" class="tiny-btn" data-party-act="accept">ACCEPT</button>
          <button type="button" class="tiny-btn" data-party-act="decline">DECLINE</button>
        </div>`;
    } else {
      partyInviteBanner.classList.add("hidden");
      partyInviteBanner.innerHTML = "";
    }
  }

  if (partyRoster) {
    if (party && party.members.length) {
      partyRoster.innerHTML = party.members
        .map((m) => {
          const lead = m.isLeader ? `<span class="pleader">LEAD</span>` : "";
          const job = m.missionTitle
            ? `<span class="pjob">${escapeHtml(m.missionTitle)}</span>`
            : `<span class="pmeta">idle</span>`;
          const kick =
            party.isLeader && !m.isLeader
              ? `<button type="button" class="tiny-btn" data-party-kick="${escapeHtml(m.posseId)}">KICK</button>`
              : "";
          return `<div class="party-row"><span class="pname">${escapeHtml(m.name)} ${lead}</span><span>${job}</span>${kick}</div>`;
        })
        .join("");
    } else {
      partyRoster.innerHTML = `<div class="party-empty">Solo. Invite someone online.</div>`;
    }
  }

  if (partyLeaveBtn) {
    if (party && party.members.length >= 2) {
      partyLeaveBtn.classList.remove("hidden");
    } else {
      partyLeaveBtn.classList.add("hidden");
    }
  }

  if (partyPresence) {
    const others = presence.filter((p) => !p.isSelf);
    if (!others.length) {
      partyPresence.innerHTML = `<div class="party-empty">Only you in this realm.</div>`;
    } else {
      partyPresence.innerHTML = others
        .map((p) => {
          const inParty = p.inParty ? " · party" : "";
          const canInvite = !party || (party.isLeader && !p.inParty);
          const btn =
            canInvite && !p.inParty
              ? `<button type="button" class="tiny-btn" data-party-invite="${escapeHtml(p.name)}">INVITE</button>`
              : p.inParty
                ? `<span class="pmeta">busy${inParty}</span>`
                : `<span class="pmeta">${escapeHtml(p.where)}</span>`;
          return `<div class="party-row"><span class="pname" title="${escapeHtml(p.where)}">${escapeHtml(p.name)}</span><span class="pmeta">${escapeHtml(p.where)}</span>${btn}</div>`;
        })
        .join("");
    }
  }
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function isBossUnit(u: UnitPublic): boolean {
  return !!(u.isPlayerLeader || u.kind === "player" || u.kind === "ai_boss");
}

function myUnits(): UnitPublic[] {
  if (!snap) return [];
  // Only living posse members (dead goons are removed server-side; leader may show while respawning)
  // Boss is always slot #1
  return snap.units
    .filter(
      (u) =>
        u.posseId === snap!.you.posseId &&
        (u.alive || u.isPlayerLeader || u.kind === "player"),
    )
    .sort((a, b) => {
      const ab = isBossUnit(a) ? 0 : 1;
      const bb = isBossUnit(b) ? 0 : 1;
      if (ab !== bb) return ab - bb;
      return a.name.localeCompare(b.name);
    });
}

function selectedUnit(): UnitPublic | undefined {
  if (!snap) return undefined;
  return myUnits().find((u) => u.id === snap!.you.selectedUnitId) ?? myUnits()[0];
}

function tierLabel(tier: number): string {
  if (tier <= 0) return "Street";
  if (tier === 1) return "Hardened";
  if (tier === 2) return "Trained";
  if (tier === 3) return "Veteran";
  if (tier === 4) return "Elite";
  return "Legend";
}

function tierStars(tier: number): string {
  if (tier <= 0) return "○ ○ ○";
  return "★".repeat(tier) + "☆".repeat(Math.max(0, 5 - tier));
}

function formatBonus(n: number): string {
  if (n > 0) return `<span class="bonus">+${n}</span>`;
  if (n < 0) return `<span class="malus">${n}</span>`;
  return `<span class="flat">·</span>`;
}

function miniStat(
  label: string,
  value: number,
  baseline = 5,
  effectKey?: keyof UnitStats,
): string {
  const b = statBonus(value, baseline);
  const cls = b > 0 ? "up" : b < 0 ? "down" : "";
  const effect = effectKey ? statEffectLines(effectKey, value) : null;
  const tip = effect
    ? `${effect.title} ${value}\n${effect.lines.join("\n")}`
    : `${label} ${value} (${b >= 0 ? "+" : ""}${b} vs baseline)`;
  return `<div class="mini-stat ${cls}" title="${escapeAttr(tip)}"><span class="k">${label}</span><span class="v">${value}</span>${b > 0 ? `<span class="pip">▲${b}</span>` : ""}</div>`;
}

function escapeAttr(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/\n/g, " · ");
}

/**
 * In-game confirm dialog. Never use window.confirm / alert / prompt —
 * they break immersion and look broken on fullscreen/mobile.
 */
type ConfirmOpts = {
  kicker?: string;
  title: string;
  body: string;
  okLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
};

let confirmResolve: ((ok: boolean) => void) | null = null;

function closeConfirm(result: boolean): void {
  confirmModal.classList.add("hidden");
  const r = confirmResolve;
  confirmResolve = null;
  r?.(result);
}

function showConfirm(opts: ConfirmOpts): Promise<boolean> {
  // Replace any pending confirm
  if (confirmResolve) closeConfirm(false);

  confirmKicker.textContent = opts.kicker ?? "CONFIRM";
  confirmTitle.textContent = opts.title;
  confirmBody.textContent = opts.body;
  confirmOk.textContent = opts.okLabel ?? "CONFIRM";
  confirmCancel.textContent = opts.cancelLabel ?? "CANCEL";
  confirmOk.classList.toggle("danger", !!opts.danger);
  confirmModal.classList.remove("hidden");
  sfx.play("ui");

  return new Promise<boolean>((resolve) => {
    confirmResolve = resolve;
  });
}

let lastPosseKey = "";
let lastCashLine = "";

function renderPosse(): void {
  if (!snap) return;
  const h = snap.you.heat ?? 0;
  const band = heatBand(h);
  const stash = snap.you.stashCash ?? 0;
  const phase: DayPhase = snap.dayPhase ?? dayPhaseFromTick(snap.tick);
  const phaseLabel = DAY_PHASE_LABEL[phase] ?? phase.toUpperCase();
  const weather = snap.weather ?? weatherFromTick(snap.tick);
  const weatherLabel = WEATHER_LABEL[weather] ?? weather.toUpperCase();
  const weatherTitle =
    weather === "clear"
      ? "Clear skies — rain is occasional"
      : weather === "storm"
        ? "Storm — heavy rain for a short window"
        : "Rain — episodic wet weather";
  const wheels = snap.you.hotWheels ?? 0;
  const marks = snap.you.crateMarks ?? 0;
  const drink = snap.you.drinkBuff;
  const cashLine = `<span class="cash" title="Pocket cash — lost on wipe">$${snap.you.cash}</span>${
    stash > 0
      ? ` <span class="stash-cash" title="Crash Pad stash — safe on wipe">⌂$${stash}</span>`
      : ""
  }${
    wheels > 0
      ? ` <span class="hot-wheels" title="Hot rides for Grease Tony">🛞${wheels}</span>`
      : ""
  }${
    marks > 0
      ? ` <span class="crate-marks" title="Crate marks Pallet Pete will fence">📦${marks}</span>`
      : ""
  }${
    drink
      ? ` <span class="drink-buff" title="Bottle juice — combat stats until it wears off">${escapeHtml(drink.label)} ${drink.remainSec}s</span>`
      : ""
  } <span class="rep">Rep ${snap.you.rep}</span> <span class="heat heat-${band}" title="Street heat — cool off at the bar or Ida's freezer">Heat ${h}</span> <span class="day-phase day-${phase}" title="City day/night cycle (~6 min) — neon brighter at night">${phaseLabel}</span> <span class="day-phase weather-${weather}" title="${weatherTitle}">${weatherLabel}</span>`;
  if (lastCashLine !== cashLine) {
    lastCashLine = cashLine;
    cashRep.innerHTML = cashLine;
  }
  if (snap.you.realmId && snap.you.realmId !== myRealmId) updateRealmHud(snap.you.realmId);
  const units = myUnits();
  const key = units
    .map(
      (u) =>
        `${u.id}:${u.name}:${u.portrait}:${JSON.stringify(u.look)}:${u.trade}:${u.takedowns}:${u.health}:${u.weapon}:${u.armor}:${u.alive}:${u.incapacitated ? 1 : 0}:${u.stats.aim},${u.stats.guts},${u.stats.muscle},${u.stats.speed},${u.stats.maxHealth}`,
    )
    .join("|") + `|sel:${snap.you.selectedUnitId}`;
  if (key === lastPosseKey) {
    renderGear();
    return;
  }
  lastPosseKey = key;

  posseList.innerHTML = "";
  units.forEach((u, i) => {
    const tier = upgradeTier(u.stats);
    const boss = isBossUnit(u);
    const role = streetRole(u.stats);
    const isMelee = u.weapon === "pipe" || u.weapon === "switchblade";
    const preview = combatPreviewLine(u.stats, isMelee);
    const portrait = unitFaceUrl(u);
    const card = document.createElement("div");
    card.className =
      "posse-card" +
      (u.id === snap!.you.selectedUnitId ? " selected" : "") +
      (tier > 0 ? " upgraded" : "") +
      (!u.alive ? " dead" : "") +
      (u.incapacitated ? " incapacitated" : "");
    card.innerHTML = `
      <div class="card-top">
        <button type="button" class="portrait-wrap clickable tier-${tier}" data-profile-unit="${escapeAttr(u.id)}" title="Open profile" aria-label="Open profile for ${escapeAttr(u.name)}">
          <img class="portrait photo" src="${portrait}" alt="" width="48" height="48" draggable="false" />
          <span class="slot-num">${i + 1}</span>
        </button>
        <div class="card-main">
          <div class="name-row">
            <span class="name">${escapeHtml(u.name)}</span>
            ${boss ? '<span class="badge boss">BOSS</span>' : ""}
            ${u.incapacitated ? '<span class="badge downed">DOWNED</span>' : ""}
            <span class="badge duty" data-trade="${u.trade}" title="${escapeAttr(u.trade ? TRADES[u.trade].effect : role.blurb)}">${u.trade ? TRADES[u.trade].name : escapeHtml(role.label)}</span>
            ${u.takedowns ? `<span class="badge stripes" title="${u.takedowns} takedowns">${crewRank(u.takedowns).title} · ${u.takedowns}</span>` : ""}
            ${tier > 0 ? `<span class="badge up-tier t${tier}">${tierLabel(tier)}</span>` : ""}
          </div>
          <div class="stars" title="Upgrade tier">${tierStars(tier)}</div>
          <div class="meta gear-line">
            <span class="wep">🔫 ${escapeHtml(WEAPONS[u.weapon].name)}</span>
            <span class="arm">🛡 ${escapeHtml(ARMORS[u.armor].name)}</span>
          </div>
          <div class="combat-preview" title="${escapeAttr(preview)}">${escapeHtml(preview)}</div>
          ${!u.alive ? '<div class="status-dead">RESPAWNING…</div>' : ""}
          ${u.incapacitated && u.alive ? '<div class="status-dead">CAN\'T FIGHT — covered by crew</div>' : ""}
        </div>
      </div>
      <div class="mini-stats">
        ${miniStat("AIM", u.stats.aim, 5, "aim")}
        ${miniStat("GUT", u.stats.guts, 5, "guts")}
        ${miniStat("MUS", u.stats.muscle, 5, "muscle")}
        ${miniStat("SPD", u.stats.speed, 5, "speed")}
      </div>
      <div class="hp" title="HP ${Math.round(u.health)} / ${u.maxHealth}">
        <span style="width:${Math.max(0, (u.health / u.maxHealth) * 100)}%"></span>
      </div>
      <div class="hp-label">${Math.round(u.health)}/${u.maxHealth} HP</div>
    `;
    card.addEventListener("click", (ev) => {
      const profileBtn = (ev.target as HTMLElement | null)?.closest?.(
        "[data-profile-unit]",
      ) as HTMLElement | null;
      if (profileBtn?.dataset.profileUnit) {
        ev.preventDefault();
        ev.stopPropagation();
        openGoonProfile(profileBtn.dataset.profileUnit);
        return;
      }
      socket?.send({ type: "intent.select", unitId: u.id });
    });
    posseList.appendChild(card);
  });
  renderGear();
}

function fillWeaponBar(
  container: HTMLElement,
  detailEl: HTMLElement,
  u: UnitPublic,
  large = false,
): void {
  const owned = new Set(u.ownedWeapons ?? [u.weapon]);
  container.innerHTML = "";
  for (const id of WEAPON_BAR_ORDER) {
    const has = owned.has(id);
    const active = u.weapon === id;
    const def = WEAPONS[id];
    const unlimited = isUnlimitedAmmo(def);
    const ammo = u.weaponAmmo?.[id];
    const ammoStr = formatWeaponAmmo(id, ammo);
    const dry = has && !unlimited && (ammo ?? 0) <= 0;
    const low =
      has && !unlimited && def.maxAmmo != null && (ammo ?? 0) > 0 && (ammo ?? 0) <= Math.ceil(def.maxAmmo * 0.2);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className =
      "icon-btn" +
      (active ? " active" : "") +
      (!has ? " locked" : "") +
      (dry ? " ammo-empty" : low ? " ammo-low" : "");
    btn.setAttribute("aria-pressed", String(active));
    btn.dataset.equip = "weapon";
    btn.dataset.itemId = id;
    btn.disabled = !has;
    const dps = weaponIdealDps(def).toFixed(0);
    btn.title = has
      ? `${def.name} — DMG ${def.damage} · RNG ${def.range} · ~${dps} DPS · AMMO ${ammoStr}`
      : `${def.name} (not owned — buy at Pawn-O-Matic)`;
    const img = document.createElement("img");
    img.src = weaponIconDataUrl(id, { active, locked: !has });
    img.alt = def.name;
    img.width = large ? 48 : 40;
    img.height = large ? 48 : 40;
    img.draggable = false;
    btn.appendChild(img);
    if (has && !unlimited) {
      const ammoTag = document.createElement("span");
      ammoTag.className = "icon-ammo" + (dry ? " empty" : low ? " low" : "");
      ammoTag.textContent = String(ammo ?? 0);
      btn.appendChild(ammoTag);
    } else if (has && unlimited && active) {
      const inf = document.createElement("span");
      inf.className = "icon-ammo inf";
      inf.textContent = "∞";
      btn.appendChild(inf);
    }
    if (has && active) {
      const tag = document.createElement("span");
      tag.className = "icon-eq";
      tag.textContent = "EQ";
      btn.appendChild(tag);
    }
    container.appendChild(btn);
  }
  const w = WEAPONS[u.weapon];
  const ammoLine = formatWeaponAmmo(u.weapon, u.weaponAmmo?.[u.weapon]);
  const dps = weaponIdealDps(w).toFixed(0);
  detailEl.innerHTML = `<b>${escapeHtml(w.name)}</b> · DMG ${w.damage} · RNG ${w.range} · ~${dps} DPS · <span class="ammo-readout">${escapeHtml(ammoLine)}</span>`;
}

function fillArmorBar(
  container: HTMLElement,
  detailEl: HTMLElement,
  u: UnitPublic,
  large = false,
): void {
  const owned = new Set(u.ownedArmors ?? [u.armor]);
  container.innerHTML = "";
  for (const id of ARMOR_BAR_ORDER) {
    const has = owned.has(id);
    const active = u.armor === id;
    const def = ARMORS[id];
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "icon-btn" + (active ? " active" : "") + (!has ? " locked" : "");
    btn.setAttribute("aria-pressed", String(active));
    btn.dataset.equip = "armor";
    btn.dataset.itemId = id;
    btn.disabled = !has;
    btn.title = has
      ? `${def.name} — −${Math.round(def.damageReduce * 100)}% dmg`
      : `${def.name} (not owned)`;
    const img = document.createElement("img");
    img.src = armorIconDataUrl(id, { active, locked: !has });
    img.alt = def.name;
    img.width = large ? 48 : 40;
    img.height = large ? 48 : 40;
    img.draggable = false;
    btn.appendChild(img);
    if (has && active) {
      const tag = document.createElement("span");
      tag.className = "icon-eq";
      tag.textContent = "EQ";
      btn.appendChild(tag);
    }
    container.appendChild(btn);
  }
  const a = ARMORS[u.armor];
  detailEl.innerHTML = `<b>${escapeHtml(a.name)}</b> · −${Math.round(a.damageReduce * 100)}% damage taken`;
}

function statBarHtml(
  label: string,
  value: number,
  max = 20,
  baseline = 5,
  effectKey?: keyof UnitStats,
): string {
  const b = statBonus(value, baseline);
  const pct = Math.min(100, Math.round((value / max) * 100));
  const boostPct = Math.min(100, Math.round((Math.max(0, baseline) / max) * 100));
  const effect = effectKey ? statEffectLines(effectKey, value) : null;
  const tip = effect
    ? `${effect.title} ${value} · ${effect.lines.join(" · ")}`
    : `${value} (baseline ${baseline})`;
  return `
    <div class="stat-bar-row ${b > 0 ? "boosted" : ""}" title="${escapeAttr(tip)}">
      <span class="stat-bar-label">${label}</span>
      <div class="stat-bar-track">
        <div class="stat-bar-base" style="width:${boostPct}%"></div>
        <div class="stat-bar-fill" style="width:${pct}%"></div>
      </div>
      <b class="stat-bar-val">${value}</b>
      ${formatBonus(b)}
    </div>`;
}

let lastGearKey = "";
let crewEditorOpen = false;
let pendingStyle: {look: NonNullable<UnitPublic["look"]>; at:number; retry:boolean} | undefined;
const bossStyle=createBossStyle(()=>myUnits().find(u=>u.isPlayerLeader),look=>{
  pendingStyle={look,at:snap!.tick,retry:true};
  socket.send({type:"settings.look",look});
  sfx.play("ui");
},renderCrewEditor);
/** Unit id for open posse profile dossier (null = closed) */
let goonProfileUnitId: string | null = null;

function renderGear(): void {
  if (!snap) return;
  // Both switches reflect the authoritative crew preference, even when gear hasn't changed.
  const enabled = snap.you.autoUpgrade;
  for (const button of autoUpgradeButtons) {
    if (button.hidden !== (enabled == null)) button.hidden = enabled == null;
    if (enabled != null && button.ariaChecked !== String(enabled)) button.ariaChecked = String(enabled);
  }
  const u = selectedUnit();
  if (!u) {
    gearEditor.classList.add("hidden");
    return;
  }
  gearEditor.classList.remove("hidden");
  const tier = upgradeTier(u.stats);
  const ownedW = (u.ownedWeapons ?? []).slice().sort().join(",");
  const ownedA = (u.ownedArmors ?? []).slice().sort().join(",");
  const ammoKey = Object.entries(u.weaponAmmo ?? {})
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}:${v}`)
    .join(",");
  const editorKey = crewEditorOpen ? [lastPosseKey, snap.you.orders?.canAssign, snap.you.orders?.hire, snap.you.cash].join("|") : "";
  const key = `${u.id}|${u.portrait}|${u.weapon}|${u.armor}|${ownedW}|${ownedA}|${ammoKey}|${u.stats.aim},${u.stats.guts},${u.stats.muscle},${u.stats.brains},${u.stats.speed},${u.stats.maxHealth}|${u.health}|${crewEditorOpen}|${editorKey}`;
  if (key === lastGearKey) return;
  lastGearKey = key;

  const portrait = unitFaceUrl(u);

  const role = streetRole(u.stats);
  const isMelee = u.weapon === "pipe" || u.weapon === "switchblade";
  const preview = combatPreviewLine(u.stats, isMelee);
  statsView.innerHTML = `
    <div class="gear-profile">
      <img class="portrait photo lg clickable" src="${portrait}" alt="" width="56" height="56" draggable="false" data-profile-unit="${escapeAttr(u.id)}" title="Open profile" />
      <div>
        <div class="gear-name">${escapeHtml(u.name)}</div>
        <div class="badge-row">
          <span class="badge role role-${role.id}" title="${escapeAttr(role.blurb)}">${escapeHtml(role.label)}</span>
          <span class="badge up-tier t${tier}">${tierLabel(tier)} ${tierStars(tier)}</span>
        </div>
        <div class="combat-preview gear" title="${escapeAttr(preview)}">${escapeHtml(preview)}</div>
        <div class="muted tiny">Click face for dossier · Train at Pawn-O-Matic / gym</div>
      </div>
    </div>
    <div class="stat-bars">
      ${statBarHtml("Aim", u.stats.aim, 20, 5, "aim")}
      ${statBarHtml("Guts", u.stats.guts, 20, 5, "guts")}
      ${statBarHtml("Muscle", u.stats.muscle, 20, 5, "muscle")}
      ${statBarHtml("Brains", u.stats.brains, 20, 5, "brains")}
      ${statBarHtml("Speed", u.stats.speed, 20, 5, "speed")}
      ${statBarHtml("Max HP", u.stats.maxHealth, 200, 100, "maxHealth")}
    </div>
  `;
  statsView.querySelector("[data-profile-unit]")?.addEventListener("click", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    const id = (ev.currentTarget as HTMLElement).dataset.profileUnit;
    if (id) openGoonProfile(id);
  });

  fillWeaponBar(weaponBar, weaponDetail, u, false);
  fillArmorBar(armorBar, armorDetail, u, false);

  if (crewEditorOpen) renderCrewEditor();
  if (goonProfileUnitId) renderGoonProfile();
}

function openGoonProfile(unitId: string): void {
  radio.close();
  goonProfileUnitId = unitId;
  goonProfileModal.classList.remove("hidden");
  sfx.play("ui");
  renderGoonProfile();
}

function closeGoonProfile(): void {
  goonProfileUnitId = null;
  goonProfileModal.classList.add("hidden");
}

function renderGoonProfile(): void {
  if (!snap || !goonProfileUnitId) return;
  const u =
    myUnits().find((x) => x.id === goonProfileUnitId) ??
    snap.units.find((x) => x.id === goonProfileUnitId);
  if (!u || u.posseId !== snap.you.posseId) {
    closeGoonProfile();
    return;
  }

  const boss = !!(u.isPlayerLeader || u.kind === "player");
  $("profileStyle").hidden=!boss;
  const tier = upgradeTier(u.stats);
  const role = streetRole(u.stats);
  const isMelee = u.weapon === "pipe" || u.weapon === "switchblade";
  const preview = combatPreviewLine(u.stats, isMelee);
  const portrait = unitFaceUrl(u);
  const recruit = RECRUITS.find(r => r.id === u.portrait);
  const story = recruit?.story ?? goonBackstory({
    id: u.id,
    name: u.name,
    gender: u.gender,
    stats: u.stats,
    boss,
  });
  const status = !u.alive
    ? "RESPAWNING"
    : u.incapacitated
      ? "DOWNED — covered by crew"
      : "ACTIVE ON THE STREETS";

  goonProfileBody.innerHTML = `
    <div class="goon-profile-hero">
      <img class="portrait photo xxl" src="${portrait}" alt="${escapeAttr(u.name)}" width="128" height="128" draggable="false" />
      <div class="goon-profile-id">
        <h3 id="goonProfileName">${escapeHtml(u.name)}</h3>
        <div class="goon-profile-meta badge-row">
          ${boss ? '<span class="badge boss">BOSS</span>' : '<span class="badge">GOON</span>'}
          <span class="badge role role-${role.id}">${escapeHtml(role.label)}</span>
          <span class="badge up-tier t${tier}">${tierLabel(tier)} ${tierStars(tier)}</span>
        </div>
        <p class="goon-profile-status muted">${escapeHtml(status)}</p>
        ${u.look ? `<p class="profile-outfit">${u.look.build} · ${wardrobe[u.look.outfit].name}
          ${u.look.coat!=="Original" ? " · "+u.look.coat+" top" : ""}
          ${u.look.pants!=="Original" ? " · "+u.look.pants+" trousers" : ""}</p>` : ""}
        <p class="muted tiny">HP ${Math.round(u.health)}/${u.maxHealth}</p>
        <p class="combat-preview gear" title="${escapeAttr(preview)}">${escapeHtml(preview)}</p>
      </div>
    </div>

    <div class="goon-profile-section">
      <h4>Backstory</h4>
      ${recruit ? `<p class="muted tiny">${escapeHtml(recruit.occupation)} · Age ${recruit.age}</p>` : ""}
      <p class="goon-profile-backstory">${escapeHtml(story)}</p>
      ${recruit ? `<p class="recruit-quote">“${escapeHtml(recruit.line)}”</p>` : ""}
    </div>

    <div class="goon-profile-section">
      <h4>Loadout</h4>
      <div class="goon-profile-gear">
        <div class="g-item">
          <span class="g-label">WEAPON</span>
          ${escapeHtml(WEAPONS[u.weapon].name)}
          <span class="muted tiny"> · AMMO ${escapeHtml(formatWeaponAmmo(u.weapon, u.weaponAmmo?.[u.weapon]))}</span>
        </div>
        <div class="g-item">
          <span class="g-label">ARMOR</span>
          ${escapeHtml(ARMORS[u.armor].name)}
        </div>
      </div>
    </div>

    <div class="goon-profile-section">
      <h4>Details · ${escapeHtml(role.label)}</h4>
      <p class="stat-role-blurb muted tiny">${escapeHtml(role.blurb)}</p>
      <div class="stat-bars wide">
        ${statBarHtml("Aim", u.stats.aim, 20, 5, "aim")}
        ${statBarHtml("Guts", u.stats.guts, 20, 5, "guts")}
        ${statBarHtml("Muscle", u.stats.muscle, 20, 5, "muscle")}
        ${statBarHtml("Brains", u.stats.brains, 20, 5, "brains")}
        ${statBarHtml("Speed", u.stats.speed, 20, 5, "speed")}
        ${statBarHtml("Max HP", u.stats.maxHealth, 200, 100, "maxHealth")}
      </div>
      <p class="muted tiny stat-legend">Aim=hit/crit · Guts=dodge+tough · Muscle=dmg/pierce · Speed=move+fire rate</p>
    </div>
  `;
}

function renderCrewEditor(): void {
  if (!snap || !crewEditorOpen || bossStyle.active) return;
  const u = selectedUnit();
  if (!u) return;
  const units = myUnits();
  const tier = upgradeTier(u.stats);
  const portrait = unitFaceUrl(u);

  crewEditorRoster.innerHTML = "";
  units.forEach((member, i) => {
    const t = upgradeTier(member.stats);
    const mRole = streetRole(member.stats);
    const img = unitFaceUrl(member);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className =
      "crew-roster-card" + (member.id === u.id ? " active" : "") + (!member.alive ? " dead" : "");
    btn.innerHTML = `
      <img class="photo" src="${img}" alt="" width="40" height="40" draggable="false" />
      <div>
        <div class="name">${i + 1}. ${escapeHtml(member.name)}</div>
        <div class="muted tiny">${member.trade ? TRADES[member.trade].name : escapeHtml(mRole.label)}<span class="roster-weapon"> · ${escapeHtml(WEAPONS[member.weapon].name)}</span> · ${tierLabel(t)}</div>
      </div>
    `;
    btn.addEventListener("click", () => {
      socket.send({ type: "intent.select", unitId: member.id });
    });
    crewEditorRoster.appendChild(btn);
  });

  const profileRole = streetRole(u.stats);
  crewEditorProfile.innerHTML = `
    <div class="crew-profile-hero">
      <img class="portrait photo xl clickable" src="${portrait}" alt="" width="72" height="72" draggable="false" data-profile-unit="${escapeAttr(u.id)}" title="Open dossier" />
      <div>
        <h3>${escapeHtml(u.name)}</h3>
        <div class="badge-row">
          <span class="badge role role-${profileRole.id}" title="${escapeAttr(profileRole.blurb)}">${escapeHtml(profileRole.label)}</span>
          <span class="badge up-tier t${tier}">${tierLabel(tier)} ${tierStars(tier)}</span>
        </div>
        <p class="muted">HP ${Math.round(u.health)}/${u.maxHealth} · ${u.alive ? "Active" : "Respawning"}</p>
        <p class="muted tiny">${escapeHtml(profileRole.blurb)} · Click face for full dossier</p>
      </div>
    </div>
  `;
  crewEditorProfile.querySelector("[data-profile-unit]")?.addEventListener("click", (ev) => {
    ev.preventDefault();
    const id = (ev.currentTarget as HTMLElement).dataset.profileUnit;
    if (id) openGoonProfile(id);
  });

  renderTrades(crewEditorProfile, u, snap, msg => socket.send(msg));
  syncCrewModelPreview(crewEditorModel, u, true);
  fillWeaponBar(crewWeaponBar, crewWeaponDetail, u, true);
  fillArmorBar(crewArmorBar, crewArmorDetail, u, true);

  const role = streetRole(u.stats);
  const isMelee = u.weapon === "pipe" || u.weapon === "switchblade";
  const preview = combatPreviewLine(u.stats, isMelee);
  crewEditorStats.innerHTML = `
    <div class="equip-label">ATTRIBUTES · ${escapeHtml(role.label)}</div>
    <p class="stat-role-blurb muted tiny">${escapeHtml(role.blurb)}</p>
    <p class="combat-preview crew" title="${escapeAttr(preview)}">${escapeHtml(preview)}</p>
    <div class="stat-bars wide">
      ${statBarHtml("Aim", u.stats.aim, 20, 5, "aim")}
      ${statBarHtml("Guts", u.stats.guts, 20, 5, "guts")}
      ${statBarHtml("Muscle", u.stats.muscle, 20, 5, "muscle")}
      ${statBarHtml("Brains", u.stats.brains, 20, 5, "brains")}
      ${statBarHtml("Speed", u.stats.speed, 20, 5, "speed")}
      ${statBarHtml("Max HP", u.stats.maxHealth, 200, 100, "maxHealth")}
    </div>
    <p class="muted tiny stat-legend">Aim=hit/crit · Guts=dodge+tough · Muscle=dmg/pierce · Speed=move+fire rate</p>
  `;
}

function openCrewEditor(): void {
  radio.close();
  crewEditorOpen = true;
  keys.up = keys.down = keys.left = keys.right = false;
  clearSteer();
  lastGearKey = "";
  crewEditorModal.classList.remove("hidden");
  renderCrewEditor();
}

function closeCrewEditor(): void {
  recruits.close();
  syncCrewModelPreview(crewEditorModel, null, false);
  crewEditorOpen = false;
  bossStyle.close();
  crewEditorModal.classList.add("hidden");
}

function onEquipBarClick(ev: MouseEvent): void {
  const btn = (ev.target as HTMLElement | null)?.closest?.("button[data-equip]") as
    | HTMLButtonElement
    | null;
  if (!btn || btn.disabled || !socket) return;
  const u = selectedUnit();
  if (!u) return;
  const kind = btn.dataset.equip;
  const itemId = btn.dataset.itemId;
  if (!kind || !itemId) return;
  if (kind === "weapon") {
    socket.send({ type: "posse.setWeapon", unitId: u.id, weaponId: itemId as WeaponId });
  } else if (kind === "armor") {
    socket.send({ type: "posse.setArmor", unitId: u.id, armorId: itemId as ArmorId });
  }
}

/** Avoid rebuilding dialogue buttons every snapshot (was eating clicks). */
let lastDialogueKey = "";

function renderDialogue(): void {
  if (!snap?.dialogue) {
    if (dialogueModal.classList.contains("in-suite")) renderSuite(dialogueModal,false);
    if (!dialogueModal.classList.contains("hidden")) voice.stop();
    dialogueModal.classList.add("hidden");
    dialogueModal.querySelector(".dialogue-card")?.classList.remove("is-dancer", "has-portrait");
    dlgProfileHeader?.classList.add("hidden");
    dlgProfileMeta?.classList.add("hidden");
    lastDialogueKey = "";
    return;
  }
  const d = snap.dialogue;
  const key = `${d.npcId}|${d.text}|${d.choices.map((c) => c.id + ":" + c.label).join(";")}|${d.voiceLineId ?? ""}`;
  dialogueModal.classList.remove("hidden");
  if (key === lastDialogueKey) return;
  lastDialogueKey = key;
  renderSuite(dialogueModal,!!d.room12);
  if(d.room12){
    dlgClose.textContent="Return to lobby";
    dlgClose.focus({preventScroll:true});
    return;
  }

  if (d.voiceLineId) {
    sfx.unlock();
    voice.play(d.voiceLineId, { force: true });
  }

  const portrait = dialoguePortraitUrl(d.npcId, d.npcName, d.gender, {
    dancerKey: d.dancerKey,
    revealStage: d.revealStage,
  });
  const station = d.npcId===VENUE_SEARCH.id || CLUB_STATIONS.some(v=>v.id===d.npcId);
  const counter=d.npcId.startsWith("clerk_");
  dialogueModal.classList.toggle("venue-counter",d.npcId===VENUE_SEARCH.id || counter);
  const hidePortrait=station || !!d.brawl;
  dlgPortraitWrap.classList.toggle("hidden",hidePortrait);
  if (!hidePortrait && dlgPortrait.getAttribute("src") !== portrait) {
    dlgPortrait.src = portrait;
  }
  dlgPortrait.alt = d.npcName;
  const card = dialogueModal.querySelector(".dialogue-card");
  card?.classList.toggle("has-portrait",!hidePortrait);
  if (card) renderEncounter(card,d,snap);
  dlgClose.textContent=d.brawl && d.choices.length ? "Back down" : "Walk away";
  const marlowe=d.npcId===MARLOWE.id;
  const isDancer = !!d.dancerKey || marlowe;
  card?.classList.toggle("is-dancer", isDancer);
  if (isDancer) {
    dlgProfileHeader.classList.remove("hidden");
    dlgProfileMeta.classList.remove("hidden");
    const deck=DECK_ACTS.find(a=>a.key===d.dancerKey);
    $("dlgProfileVenue").textContent=marlowe ? "Last Resort" : deck ? DAYDREAM.name : "The Titty Twister";
    dlgProfileRole.textContent = marlowe ? "Companion · "+MARLOWE.age : `Featured talent · ${deck?.age ?? DANCERS.find(a=>a.key===d.dancerKey)?.age ?? ""}`;
    const st = Math.max(0, Math.min(2, Math.floor(d.revealStage ?? 0)));
    dlgProfileStage.textContent = marlowe ? "Private bookings" : deck ? "North pier · Sunset set" : DANCER_STAGE_LABELS[st] ?? DANCER_STAGE_LABELS[0]!;
  } else {
    dlgProfileHeader.classList.add("hidden");
    dlgProfileMeta.classList.add("hidden");
  }

  dlgName.textContent = d.brawl ? "Bar fight · "+d.npcName : d.npcName;
  dlgText.textContent = d.brawl && !d.text ? "Duck under hooks, parry jabs and sidestep a rush. First win earns 1 rep." : d.text;
  dlgChoices.innerHTML = "";
  for (const c of d.choices) {
    if((counter || d.npcId===VENUE_SEARCH.id || d.npcId.startsWith("deck_")) && c.id==="bye") continue;
    const b = document.createElement("button");
    b.type = "button";
    // Friendlier labels for club talent
    const toneTag = isDancer
      ? c.id === "tip_dancer"
        ? "💵"
        : c.id === "flirt_dancer"
          ? "💋"
          : "·"
      : `[${c.tone}]`;
    b.dataset.choice = c.id;
    b.textContent = marlowe || station || counter || d.guest ? c.label : isDancer ? `${toneTag} ${c.label}` : `[${c.tone}] ${c.label}`;
    b.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      socket.send({ type: "dialogue.choice", choiceId: c.id });
    });
    dlgChoices.appendChild(b);
  }
}

/** Avoid rebuilding shop buttons every snapshot (was eating all clicks). */
let lastShopKey = "";
let lastJobBoardKey = "";

function shopTargetUnitId(): string | null {
  if (!snap) return null;
  const u = selectedUnit();
  if (u) return u.id;
  return snap.you.selectedUnitId || null;
}

function renderJobBoard(): void {
  if (!snap?.jobBoard) {
    jobBoardModal.classList.add("hidden");
    lastJobBoardKey = "";
    return;
  }
  const jb = snap.jobBoard;
  jobBoardModal.classList.remove("hidden");
  jobBoardTitle.textContent = jb.title || "Job Board";
  const key = JSON.stringify(jb.offers);
  if (key === lastJobBoardKey) return;
  lastJobBoardKey = key;

  jobBoardOffers.innerHTML = "";
  for (const offer of jb.offers) {
    const card = document.createElement("article");
    card.className = "job-offer";
    card.innerHTML = `
      <div class="job-offer-head">
        <span class="job-type"></span>
        <span class="job-diff" aria-label="Difficulty ${offer.difficulty} of 3">${"★".repeat(offer.difficulty)}${"☆".repeat(3 - offer.difficulty)}</span>
      </div>
      <h3>${escapeHtml(offer.title)}</h3>
      <p class="job-blurb">${escapeHtml(offer.blurb)}</p>
      <div class="job-offer-foot">
        <span class="job-pay">$${offer.rewardCash} ${offer.rewardRep ? `· +${offer.rewardRep} rep` : "· cash only"}</span>
        <button type="button" class="job-accept" data-mission-id="${escapeHtml(offer.id)}">ACCEPT</button>
      </div>
    `;
    decorateContractOffer(card, offer);
    jobBoardOffers.appendChild(card);
  }
  resetContractFilters(jobBoardOffers);
}

const crossCrew = $("crossCrew");
crossCrew.addEventListener("click", () => {
  const expanded = gameEl.classList.toggle("show-cross-crew");
  crossCrew.setAttribute("aria-expanded", String(expanded));
  crossCrew.textContent = expanded ? "Fold crew" : "Crew";
});
let missionObjectiveKey = "";
function renderMissionHud(): void {
  const crossing = snap?.mission?.id === "neon_crossfire";
  if (!crossing && gameEl.classList.contains("crossfire")) {
    gameEl.classList.remove("show-cross-crew");
    crossCrew.setAttribute("aria-expanded","false");
    crossCrew.textContent="Crew";
  }
  gameEl.classList.toggle("crossfire",crossing);
  if (!snap?.mission || snap.mission.phase === "complete" || snap.mission.phase === "failed") {
    missionHud.classList.add("hidden");
    return;
  }
  const m = snap.mission;
  missionHud.classList.remove("hidden");
  missionHud.classList.toggle("extract", m.phase === "extract");
  const next = m.objectives.find(o => !o.done);
  const key = [m.id, next?.label, missionStage(m)].join("/");
  if (key !== missionObjectiveKey) {
    missionObjectiveKey = key;
    missionHudTitle.textContent = m.title;
    missionHud.querySelector(".mission-hud-kicker")!.textContent = missionStage(m);
    missionHudObjectives.replaceChildren();
    // Vault and extraction orders describe the current choice themselves.
    if (next && m.phase !== "extract" && m.vault?.stage !== "alarm") {
      const li = document.createElement("li");
      li.textContent = next.label;
      missionHudObjectives.appendChild(li);
    }
  }
  const holdMeta = document.getElementById("missionHudHoldMeta");
  if (m.progress != null) {
    missionHudProgress.classList.remove("hidden");
    missionHudBar.style.width = `${Math.round(m.progress * 100)}%`;
    const partyHold =
      m.holdersTotal != null && m.holdersTotal > 1 && m.holdersOnPoint != null;
    missionHudProgress.classList.toggle("party-hold", !!partyHold);
    if (holdMeta) {
      if (partyHold) {
        const on = m.holdersOnPoint ?? 0;
        const total = m.holdersTotal ?? 0;
        const secs =
          m.timeLeft != null ? ` · ${Math.ceil(m.timeLeft)}s` : "";
        holdMeta.textContent =
          on > 0
            ? `PARTY HOLD · ${on}/${total} on point${secs}`
            : `PARTY HOLD · 0/${total} on point — get there${secs}`;
        holdMeta.classList.remove("empty");
      } else if (m.timeLeft != null && m.progress < 1) {
        holdMeta.textContent = `HOLD · ${Math.ceil(m.timeLeft)}s left`;
        holdMeta.classList.remove("empty");
      } else {
        holdMeta.textContent = "";
        holdMeta.classList.add("empty");
      }
    }
  } else {
    missionHudProgress.classList.add("hidden");
    if (holdMeta) {
      holdMeta.textContent = "";
      holdMeta.classList.add("empty");
    }
  }
}

// A job or story card takes the coach's place without losing tutorial progress.
const storyActions = document.createElement("div");
storyActions.className = "story-actions";
tutorialHud.append(storyActions);
let storyKey = "";
let tuckedStage = "";

function renderTutorialHud(): void {
  if (snap?.mission) {
    tutorialHud.classList.add("hidden");
    return;
  }
  const stage = snap?.you.wire;
  const story = !!stage && (stage === "motel" || stage === "drop") && tuckedStage !== stage &&
    !snap?.you.insideBuildingId && !snap?.mission;
  const key = story ? stage : "lesson";
  if (storyKey !== key) {
    storyKey = key;
    tutorialHud.classList.toggle("on-wire", story);
    tutorialHud.querySelector(".tutorial-kicker")!.textContent = story ? "THE DEAD LINE" : "FIRST SESSION";
    tutorialSkip.textContent = story ? "HIDE" : "SKIP";
    storyActions.replaceChildren();
    if (story && snap) {
      tutorialHud.style.setProperty("--progress", stage === "motel" ? "66.67%" : "100%");
      tutorialStepNum.textContent = stage === "motel" ? "2/3" : "3/3";
      tutorialTitle.textContent = stage === "motel" ? "Pick up at the Last Resort" : "One tape. Two buyers.";
      tutorialBody.textContent = stage === "motel" ? "June's dead husband is taking calls on Sunset Mile." : "Choose where to take the tape. You'll confirm the deal there.";
      tutorialHint.textContent = "";
      for (const stop of wireStops(stage)) {
        const p = snap.props.find(prop => prop.id === stop.id);
        if (!p) continue;
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.wire = p.id;
        button.textContent = `➜ ${stop.label} · ${stop.payoff}`;
        button.onclick = () => { sfx.play("route"); clickInteractAt(p.x, p.y, undefined, false, p.id); };
        storyActions.append(button);
      }
    }
  }
  if (story) {
    tutorialHud.classList.remove("hidden");
    return;
  }
  if (!snap?.tutorial) {
    tutorialHud.classList.add("hidden");
    return;
  }
  const t = snap.tutorial;
  tutorialHud.classList.remove("hidden");
  tutorialStepNum.textContent = `${t.stepIndex}/${t.stepCount}`;
  tutorialHud.style.setProperty("--progress", (100 * t.stepIndex / t.stepCount) + "%");
  tutorialTitle.textContent = t.title;
  if (isMobileLayout()) {
    tutorialBody.textContent = t.step === "go_bar"
      ? "Head northwest to the bar. In Use mode, tap the door under the red sign to walk in. Downtown is safe."
      : t.step === "stash_pad"
        ? "Head west of the bar. Enter the Crash Pad and move away from the exit to use the stash. Bank your cash before a wipe."
        : t.body;
    tutorialHint.textContent = t.hintX != null && !snap.you.insideBuildingId
      ? "Tap MAP to plot a route." : "Use mode lets you tap people and doors.";
    return;
  }
  tutorialBody.textContent = t.body;
  if (t.hintX != null && t.hintY != null) {
    tutorialHint.textContent = "Open MAP to route your crew or use WASD.";
  } else {
    tutorialHint.textContent = "Follow the prompt — E to interact when in range.";
  }
}

function openDistrictMap(): void {
  radio.close();
  districtMapModal.classList.remove("hidden");
  renderDistrictMap();
  sfx.play("ui");
}

function closeDistrictMap(): void {
  districtMapModal.classList.add("hidden");
}

function renderMemorialWall(): void {
  if (!snap?.memorialOpen) return;
  const list = snap.memorials ?? [];
  memorialCount.textContent =
    list.length === 0 ? "No names yet. Lucky you." : `${list.length} name${list.length === 1 ? "" : "s"} on the wall`;
  memorialList.innerHTML = "";
  if (list.length === 0) {
    memorialList.innerHTML =
      `<p class="memorial-empty">The wall is blank. Hire meat, take jobs, try not to fill it.</p>`;
    return;
  }
  for (const m of list) {
    const card = document.createElement("article");
    card.className = "memorial-entry";
    const who = m.gender === "female" ? "She" : m.gender === "male" ? "He" : "They";
    const face = unitFaceUrl(m);
    card.innerHTML = `
      <img class="photo memorial-face" src="${face}" alt="" width="48" height="48" draggable="false" />
      <div class="memorial-body">
        <div class="memorial-name">${escapeHtml(m.name)}</div>
        <p class="memorial-epitaph">"${escapeHtml(m.epitaph)}"</p>
        <p class="memorial-cause">${escapeHtml(m.cause)}</p>
        <p class="muted tiny">${who} will be remembered. Briefly.</p>
      </div>
    `;
    memorialList.appendChild(card);
  }
}

function openMemorialWall(): void {
  radio.close();
  socket.send({ type: "memorial.open" });
  sfx.play("ui");
}

function closeMemorialWall(): void {
  socket.send({ type: "memorial.close" });
}

function renderDistrictMap(): void {
  if (!snap) return;
  renderCityMap(snap, (x, y) => {
    pendingInteract = null;
    keys.up = keys.down = keys.left = keys.right = false;
    clearSteer();
    socket.send({ type: "map.ping", x, y });
    sfx.play("route");
    closeDistrictMap();
  });
}

let lastStashKey = "";

function renderStash(): void {
  if (!snap?.stash) {
    stashModal.classList.add("hidden");
    lastStashKey = "";
    return;
  }
  stashModal.classList.remove("hidden");
  const st = snap.stash;
  const u = selectedUnit();
  stashPocketCash.textContent = `$${st.pocketCash}`;
  stashCashAmt.textContent = `$${st.cash}`;
  stashUnitName.textContent = u?.name ?? "—";

  // Nudge when pocket cash is still at risk
  if (st.pocketCash >= 50) {
    stashRiskBanner.classList.remove("hidden");
    stashRiskBanner.textContent =
      st.cash === 0
        ? `$${st.pocketCash} in your pockets dies with you. Stash all (or half) before you hit the war zone.`
        : `Still packing $${st.pocketCash} on the street. House is holding $${st.cash} safe.`;
  } else {
    stashRiskBanner.classList.add("hidden");
  }

  const ownedW = (u?.ownedWeapons ?? []).slice().sort().join(",");
  const ownedA = (u?.ownedArmors ?? []).slice().sort().join(",");
  const rosterKey = myUnits()
    .map((m) => `${m.id}:${m.alive ? 1 : 0}`)
    .join(",");
  const key = `${st.cash}|${st.pocketCash}|${st.weapons.join(",")}|${st.armors.join(",")}|${u?.id}|${ownedW}|${ownedA}|${rosterKey}`;
  if (key === lastStashKey) return;
  lastStashKey = key;

  // Crew chips (same pattern as pawn shop)
  stashUnitRow.innerHTML = "";
  for (const m of myUnits()) {
    if (!m.alive && !(m.isPlayerLeader || m.kind === "player")) continue;
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "shop-buyer-chip" + (m.id === u?.id ? " active" : "");
    chip.dataset.selectUnit = m.id;
    const img = unitFaceUrl(m);
    chip.innerHTML = `
      <img class="photo" src="${img}" alt="" width="32" height="32" draggable="false" />
      <span>${escapeHtml(m.name.split(" ")[0] ?? m.name)}</span>
    `;
    stashUnitRow.appendChild(chip);
  }

  stashCarried.innerHTML = "";
  if (u) {
    for (const id of u.ownedWeapons ?? []) {
      if (id === "pipe") continue;
      const w = WEAPONS[id];
      if (!w) continue;
      const ammo = isUnlimitedAmmo(w)
        ? "∞ ammo"
        : formatWeaponAmmo(id, u.weaponAmmo?.[id]);
      const b = document.createElement("button");
      b.type = "button";
      b.className = "shop-item";
      b.dataset.stashAction = "depositWeapon";
      b.dataset.itemId = id;
      b.innerHTML = `
        <img class="shop-item-icon" src="${weaponIconDataUrl(id)}" alt="" width="40" height="40" draggable="false" />
        <div class="shop-item-body">
          <div class="shop-item-name">${escapeHtml(w.name)}</div>
          <div class="shop-item-meta">On ${escapeHtml(u.name)} · ${ammo} · drops on wipe</div>
        </div>
        <div class="shop-item-price">STASH →</div>`;
      stashCarried.appendChild(b);
    }
    for (const id of u.ownedArmors ?? []) {
      if (id === "none") continue;
      const a = ARMORS[id];
      if (!a) continue;
      const b = document.createElement("button");
      b.type = "button";
      b.className = "shop-item";
      b.dataset.stashAction = "depositArmor";
      b.dataset.itemId = id;
      b.innerHTML = `
        <img class="shop-item-icon" src="${armorIconDataUrl(id)}" alt="" width="40" height="40" draggable="false" />
        <div class="shop-item-body">
          <div class="shop-item-name">${escapeHtml(a.name)}</div>
          <div class="shop-item-meta">On ${escapeHtml(u.name)} · drops on wipe</div>
        </div>
        <div class="shop-item-price">STASH →</div>`;
      stashCarried.appendChild(b);
    }
  }
  if (!stashCarried.children.length) {
    stashCarried.innerHTML = `<p class="muted tiny">Nothing worth stashing on this goon (pipe only). Pick another face above, or take gear from the house.</p>`;
  }

  stashStored.innerHTML = "";
  // Collapse stacks for display
  const wCount = new Map<string, number>();
  for (const id of st.weapons) wCount.set(id, (wCount.get(id) ?? 0) + 1);
  const aCount = new Map<string, number>();
  for (const id of st.armors) aCount.set(id, (aCount.get(id) ?? 0) + 1);
  for (const [id, n] of wCount) {
    const w = WEAPONS[id as WeaponId];
    if (!w) continue;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "shop-item";
    b.dataset.stashAction = "withdrawWeapon";
    b.dataset.itemId = id;
    b.innerHTML = `
      <img class="shop-item-icon" src="${weaponIconDataUrl(id as WeaponId)}" alt="" width="40" height="40" draggable="false" />
      <div class="shop-item-body">
        <div class="shop-item-name">${escapeHtml(w.name)}${n > 1 ? ` ×${n}` : ""}</div>
        <div class="shop-item-meta">Safe in the house · equip on ${escapeHtml(u?.name ?? "selected")}</div>
      </div>
      <div class="shop-item-price">← TAKE</div>`;
    stashStored.appendChild(b);
  }
  for (const [id, n] of aCount) {
    const a = ARMORS[id as ArmorId];
    if (!a) continue;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "shop-item";
    b.dataset.stashAction = "withdrawArmor";
    b.dataset.itemId = id;
    b.innerHTML = `
      <img class="shop-item-icon" src="${armorIconDataUrl(id as ArmorId)}" alt="" width="40" height="40" draggable="false" />
      <div class="shop-item-body">
        <div class="shop-item-name">${escapeHtml(a.name)}${n > 1 ? ` ×${n}` : ""}</div>
        <div class="shop-item-meta">Safe in the house · equip on ${escapeHtml(u?.name ?? "selected")}</div>
      </div>
      <div class="shop-item-price">← TAKE</div>`;
    stashStored.appendChild(b);
  }
  if (!stashStored.children.length) {
    stashStored.innerHTML = `<p class="muted tiny">Empty shelves. Dump a loadout or stash guns before a war zone run.</p>`;
  }
}

function onStashClick(e: MouseEvent): void {
  const t = (e.target as HTMLElement).closest("button[data-stash-action]") as HTMLButtonElement | null;
  if (!t || !snap) return;
  const action = t.dataset.stashAction;
  const itemId = t.dataset.itemId;
  const unitId = selectedUnit()?.id ?? snap.you.selectedUnitId;
  if (!unitId || !action) return;
  e.preventDefault();
  if (action === "depositWeapon" && itemId) {
    socket.send({ type: "stash.depositWeapon", weaponId: itemId as WeaponId, unitId });
  } else if (action === "withdrawWeapon" && itemId) {
    socket.send({ type: "stash.withdrawWeapon", weaponId: itemId as WeaponId, unitId });
  } else if (action === "depositArmor" && itemId) {
    socket.send({ type: "stash.depositArmor", armorId: itemId as ArmorId, unitId });
  } else if (action === "withdrawArmor" && itemId) {
    socket.send({ type: "stash.withdrawArmor", armorId: itemId as ArmorId, unitId });
  }
}

let lastShopVoiceKey = "";

function renderShop(): void {
  if (!snap?.shop) {
    shopModal.classList.add("hidden");
    lastShopKey = "";
    lastShopVoiceKey = "";
    return;
  }
  shopModal.classList.remove("hidden");
  const cat = shopCatalog(snap.shop.buildingId);
  shopTitle.textContent = (snap.shop.shopName || "Shop").toUpperCase();
  if (shopLogo) shopLogo.textContent = cat.logo;
  if (shopTagline) shopTagline.textContent = cat.tagline;
  shopCash.textContent = `$${snap.you.cash}`;
  const u = selectedUnit();
  shopUnitName.textContent = u?.name ?? "—";

  // Play open bark once per shop session
  const shopVoiceKey = `${snap.shop.buildingId}|${snap.shop.voiceLineId ?? ""}`;
  if (snap.shop.voiceLineId && shopVoiceKey !== lastShopVoiceKey) {
    lastShopVoiceKey = shopVoiceKey;
    sfx.unlock();
    voice.play(snap.shop.voiceLineId, { force: true });
  }

  const ownedW = (u?.ownedWeapons ?? []).slice().sort().join(",");
  const ownedA = (u?.ownedArmors ?? []).slice().sort().join(",");
  const ammoKey = Object.entries(u?.weaponAmmo ?? {})
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}:${v}`)
    .join(",");
  const rosterKey = myUnits()
    .map((m) => m.id)
    .join(",");
  const heat = snap.you.heat ?? 0;
  const rep = snap.you.rep ?? 0;
  const key = `${snap.shop.buildingId}|${snap.shop.shopName}|${u?.id ?? ""}|${ownedW}|${ownedA}|${ammoKey}|${snap.you.cash}|${heat}|${rep}|${rosterKey}|${u?.stats.aim},${u?.stats.guts}`;
  if (key === lastShopKey) return;
  lastShopKey = key;

  // Buyer chips
  shopBuyerRow.innerHTML = "";
  for (const m of myUnits()) {
    if (!m.alive && !(m.isPlayerLeader || m.kind === "player")) continue;
    const t = upgradeTier(m.stats);
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "shop-buyer-chip" + (m.id === u?.id ? " active" : "");
    chip.dataset.selectUnit = m.id;
    const img = unitFaceUrl(m);
    chip.innerHTML = `
      <img class="photo" src="${img}" alt="" width="32" height="32" draggable="false" />
      <span>${escapeHtml(m.name.split(" ")[0] ?? m.name)}</span>
    `;
    shopBuyerRow.appendChild(chip);
  }

  shopWeapons.innerHTML = "";
  if (shopWeaponsCol) shopWeaponsCol.classList.toggle("is-empty", cat.weapons.length === 0);
  if (shopArmorCol) shopArmorCol.classList.toggle("is-empty", cat.armors.length === 0);
  if (shopUpgradesCol) shopUpgradesCol.classList.toggle("is-empty", cat.upgrades.length === 0);
  const colCount =
    (cat.weapons.length ? 1 : 0) + (cat.armors.length ? 1 : 0) + (cat.upgrades.length ? 1 : 0);
  if (shopCols) {
    shopCols.classList.toggle("cols-1", colCount === 1);
    shopCols.classList.toggle("cols-2", colCount === 2);
  }
  for (const id of cat.weapons) {
    const w = WEAPONS[id];
    const owned = u?.ownedWeapons?.includes(id);
    const needRep = w.minRep ?? 0;
    const locked = !owned && rep < needRep;
    const price = shopPrice(w.price, heat);
    const canAfford = snap.you.cash >= price;
    const unlimited = isUnlimitedAmmo(w);
    const ammoStr = owned ? formatWeaponAmmo(id, u?.weaponAmmo?.[id]) : unlimited ? "∞" : `${w.startingAmmo}/${w.maxAmmo}`;
    const dps = weaponIdealDps(w).toFixed(0);
    const b = document.createElement("button");
    b.type = "button";
    b.className =
      "shop-item" +
      (owned ? " owned" : "") +
      (locked ? " locked" : "") +
      (!owned && !locked && !canAfford ? " broke" : "");
    b.dataset.shopAction = "weapon";
    b.dataset.itemId = id;
    if (locked) b.disabled = true;
    const priceLabel = owned
      ? "EQUIP"
      : locked
        ? `REP ${needRep}`
        : price !== w.price
          ? `$${price}*`
          : `$${price}`;
    b.innerHTML = `
      <img class="shop-item-icon" src="${weaponIconDataUrl(id, { active: u?.weapon === id, locked })}" alt="" width="40" height="40" draggable="false" />
      <div class="shop-item-body">
        <div class="shop-item-name">${escapeHtml(w.name)}</div>
        <div class="shop-item-meta">DMG ${w.damage} · RNG ${w.range} · ~${dps} DPS · AMMO ${ammoStr}${needRep > 0 ? ` · Rep ${needRep}` : ""}</div>
        <div class="shop-item-desc">${escapeHtml(w.description)}</div>
      </div>
      <div class="shop-item-price">${priceLabel}</div>
    `;
    shopWeapons.appendChild(b);

    // Refill row for owned limited weapons that aren't full
    if (owned && !unlimited && w.maxAmmo != null && u) {
      const cur = u.weaponAmmo?.[id] ?? 0;
      const full = cur >= w.maxAmmo;
      const refillList = shopPrice(w.refillPrice, heat);
      const canRefill = snap.you.cash >= refillList;
      const rb = document.createElement("button");
      rb.type = "button";
      rb.className =
        "shop-item shop-ammo" + (full ? " owned" : "") + (!full && !canRefill ? " broke" : "");
      rb.dataset.shopAction = "ammo";
      rb.dataset.itemId = id;
      if (full) rb.disabled = true;
      rb.innerHTML = `
        <div class="shop-upgrade-glyph">▸</div>
        <div class="shop-item-body">
          <div class="shop-item-name">Ammo · ${escapeHtml(w.name)}</div>
          <div class="shop-item-meta">${cur}/${w.maxAmmo} rounds${full ? " · topped off" : " · full top-up"}</div>
          <div class="shop-item-desc">${escapeHtml(snap.shop.shopName)} belt feed. Heat tax applies when the street is hot.</div>
        </div>
        <div class="shop-item-price">${full ? "FULL" : refillList !== w.refillPrice ? `$${refillList}*` : `$${refillList}`}</div>
      `;
      shopWeapons.appendChild(rb);
    }
  }

  shopArmor.innerHTML = "";
  for (const id of cat.armors) {
    const a = ARMORS[id];
    const owned = u?.ownedArmors?.includes(id);
    const needRep = a.minRep ?? 0;
    const locked = !owned && rep < needRep;
    const price = shopPrice(a.price, heat);
    const canAfford = snap.you.cash >= price;
    const b = document.createElement("button");
    b.type = "button";
    b.className =
      "shop-item" +
      (owned ? " owned" : "") +
      (locked ? " locked" : "") +
      (!owned && !locked && !canAfford ? " broke" : "");
    b.dataset.shopAction = "armor";
    b.dataset.itemId = id;
    if (locked) b.disabled = true;
    const priceLabel = owned
      ? "EQUIP"
      : locked
        ? `REP ${needRep}`
        : a.price <= 0
          ? "FREE"
          : price !== a.price
            ? `$${price}*`
            : `$${price}`;
    b.innerHTML = `
      <img class="shop-item-icon" src="${armorIconDataUrl(id, { active: u?.armor === id, locked })}" alt="" width="40" height="40" draggable="false" />
      <div class="shop-item-body">
        <div class="shop-item-name">${escapeHtml(a.name)}</div>
        <div class="shop-item-meta">−${Math.round(a.damageReduce * 100)}% dmg${needRep > 0 ? ` · Rep ${needRep}` : ""}</div>
        <div class="shop-item-desc">${escapeHtml(a.description)}</div>
      </div>
      <div class="shop-item-price">${priceLabel}</div>
    `;
    shopArmor.appendChild(b);
  }

  shopUpgrades.innerHTML = "";
  for (const id of cat.upgrades) {
    const up = UPGRADES[id];
    const needRep = up.minRep ?? 0;
    const locked = rep < needRep;
    const price = shopPrice(up.price, heat);
    const canAfford = snap.you.cash >= price;
    const b = document.createElement("button");
    b.type = "button";
    b.className =
      "shop-item upgrade" + (locked ? " locked" : "") + (!locked && !canAfford ? " broke" : "");
    b.dataset.shopAction = "upgrade";
    b.dataset.itemId = id;
    if (locked) b.disabled = true;
    b.innerHTML = `
      <div class="shop-upgrade-glyph">${id === "medkit" || id === "ice_pack" ? "+" : id === "cheap_beer" || id === "rotgut" || id === "whiskey" ? "🥃" : "▲"}</div>
      <div class="shop-item-body">
        <div class="shop-item-name">${escapeHtml(up.name)}</div>
        <div class="shop-item-desc">${escapeHtml(up.description)}${needRep > 0 ? ` · Rep ${needRep}` : ""}</div>
      </div>
      <div class="shop-item-price">${locked ? `REP ${needRep}` : price !== up.price ? `$${price}*` : `$${price}`}</div>
    `;
    shopUpgrades.appendChild(b);
  }
}

function onShopClick(ev: MouseEvent): void {
  const selectBtn = (ev.target as HTMLElement | null)?.closest?.(
    "button[data-select-unit]",
  ) as HTMLButtonElement | null;
  if (selectBtn?.dataset.selectUnit && socket) {
    ev.preventDefault();
    socket.send({ type: "intent.select", unitId: selectBtn.dataset.selectUnit });
    return;
  }

  const btn = (ev.target as HTMLElement | null)?.closest?.("button[data-shop-action]") as
    | HTMLButtonElement
    | null;
  if (!btn || !socket) return;
  ev.preventDefault();
  ev.stopPropagation();

  const unitId = shopTargetUnitId();
  if (!unitId) {
    pushEvent("Select a posse member first.");
    return;
  }
  const action = btn.dataset.shopAction;
  const itemId = btn.dataset.itemId;
  if (!action || !itemId) return;

  if (action === "weapon") {
    socket.send({ type: "shop.buyWeapon", weaponId: itemId as WeaponId, unitId });
  } else if (action === "armor") {
    socket.send({ type: "shop.buyArmor", armorId: itemId as ArmorId, unitId });
  } else if (action === "upgrade") {
    socket.send({ type: "shop.buyUpgrade", upgradeId: itemId as UpgradeId, unitId });
  } else if (action === "ammo") {
    socket.send({ type: "shop.buyAmmo", weaponId: itemId as WeaponId, unitId });
  }
}

function updateActionBanner(s: WorldSnapshot): void {
  const action = s.you.action || "IDLE";
  const detail = s.you.actionDetail;
  const aboard=s.you.insideBuildingId===DAYDREAM.id;
  actionStatus.textContent = aboard ? "OFF DUTY" : action;
  actionDetail.textContent = aboard ? "" : detail ?? "";
  actionBanner.classList.remove("assault", "moving", "idle", "safe", "war");
  if (action === "ASSASSINATE" || action === "ENGAGING" || action === "ALERT") {
    actionBanner.classList.add("assault");
  } else if (action === "GOING" || action === "MOVING") {
    actionBanner.classList.add("moving");
  } else {
    actionBanner.classList.add("idle");
  }
  if (s.you.inSafeZone) actionBanner.classList.add("safe");
  else actionBanner.classList.add("war");
}

/** Fixed top-of-HUD place name (not drawn in world space). */
function updateInteriorPlaceHud(s: WorldSnapshot): void {
  $("game").classList.toggle("at-twister",!!s.you.clubTrack);
  const b = s.buildings.find((bb) => bb.id === s.you.insideBuildingId);
  $("game").classList.toggle("at-venue",b?.kind==="venue");
  $("game").classList.toggle("in-raid",!!s.mission?.instanced);
  if (!interiorPlace || !interiorPlaceName) return;
  if (!s.you.insideBuildingId) {
    interiorPlace.classList.add("hidden");
    interiorPlace.classList.remove("club");
    return;
  }
  const name = (b?.name ?? "Interior").toUpperCase();
  interiorPlaceName.textContent = name;
  interiorPlace.classList.remove("hidden");
  const isClub = b?.id === "club_neon" || /titty|twister/i.test(b?.name ?? "");
  interiorPlace.classList.toggle("club", isClub);
}

function updateZoneObjective(s: WorldSnapshot): void {
  const venue=VENUES.find(v=>v.id===s.you.insideBuildingId);
  if(venue || s.you.insideBuildingId===DAYDREAM.id){
    objective.classList.remove("zone-war");
    objective.classList.add("zone-safe");
    objective.textContent=venue ? venue.host+" · "+venue.blurb : "Deck party · Meet the dancers · Safe aboard";
    return;
  }
  const compact = isMobileLayout();
  if (s.mission && (s.mission.phase === "active" || s.mission.phase === "extract")) {
    const m = s.mission;
    const place = m.instanced ? "PRIVATE RAID" : s.you.inSafeZone ? "SAFE" : "PvP";
    objective.textContent = `${place} · Take $${missionTake(m)}${m.rewardRep ? ` · +${m.rewardRep} rep` : ""}`;
    objective.classList.toggle("zone-safe", s.you.inSafeZone || m.phase === "extract");
    objective.classList.toggle("zone-war", !s.you.inSafeZone && m.phase !== "extract");
    return;
  }
  if (!s.you.insideBuildingId && (s.you.wire === "motel" || s.you.wire === "drop")) {
    const here = s.you.inSafeZone ? "SAFE" : "WAR";
    objective.textContent = `${here} · ${s.you.districtName} · ${s.you.wire === "motel" ? "Motel phone" : "Deliver tape"}`;
    objective.classList.toggle("zone-safe", s.you.inSafeZone);
    objective.classList.toggle("zone-war", !s.you.inSafeZone);
    return;
  }
  if (s.tutorial) {
    const hint =
      s.tutorial.hintX != null && s.tutorial.hintY != null
        ? ` → (${Math.round(s.tutorial.hintX)}, ${Math.round(s.tutorial.hintY)})`
        : "";
    objective.textContent = compact
      ? `TUT ${s.tutorial.stepIndex}/${s.tutorial.stepCount} · ${s.tutorial.title}`
      : `TUTORIAL ${s.tutorial.stepIndex}/${s.tutorial.stepCount}: ${s.tutorial.title}${hint}`;
    objective.classList.remove("zone-safe", "zone-war");
    objective.classList.add("zone-safe");
    return;
  }
  if (s.you.insideBuildingId) {
    // Building name is on #interiorPlace; objective keeps a short exit tip
    objective.textContent = compact ? "Tap EXIT to leave" : "Near the green EXIT · E or click door to leave";
    objective.classList.remove("zone-safe", "zone-war");
    objective.classList.add("zone-safe");
    return;
  }
  const distLabel = s.you.districtName
    ? compact
      ? s.you.districtName
      : s.you.districtName
    : null;
  if (s.you.inSafeZone) {
    objective.textContent = compact
      ? distLabel
        ? `SAFE · ${distLabel}`
        : "SAFE DOWNTOWN (PvE)"
      : distLabel
        ? `${distLabel} (PvE) — M map · V memorial · recruit · Rita`
        : "SAFE DOWNTOWN (PvE) — recruit · shop · no murders · Rita has jobs";
    objective.classList.remove("zone-war");
    objective.classList.add("zone-safe");
  } else {
    objective.textContent = compact
      ? distLabel
        ? `WAR · ${distLabel}`
        : "WAR ZONE (PvP)"
      : distLabel
        ? `${distLabel} — PvP · RMB attack · M for map`
        : "WAR ZONE (PvP) — rival gangs · RMB attack · survive";
    objective.classList.remove("zone-safe");
    objective.classList.add("zone-war");
  }
}

function setCrewCollapsed(collapsed: boolean): void {
  possePanel.classList.toggle("collapsed", collapsed);
  possePanelToggle.setAttribute("aria-expanded", String(!collapsed));
  possePanelToggle.title = collapsed ? "Expand your crew" : "Collapse your crew";
  syncMobileHudTop();
}

/** Keep status bar just under floating CREW button / expanded crew strip (+ cash chip). */
function syncMobileHudTop(): void {
  if (!isMobileLayout()) return;
  let bottom = possePanelToggle.getBoundingClientRect().bottom;
  if (!possePanel.classList.contains("collapsed")) {
    bottom = Math.max(bottom, possePanel.getBoundingClientRect().bottom);
  } else if (cashRep) {
    const c = cashRep.getBoundingClientRect();
    if (c.height > 0) bottom = Math.max(bottom, c.bottom);
  }
  document.documentElement.style.setProperty(
    "--mobile-hud-top",
    `${Math.ceil(bottom + 6)}px`,
  );
}

/** Last layer we saw — clear pending interact when entering/leaving a building */
let lastInsideBuildingId: string | null | undefined = undefined;

function onSnapshot(s: WorldSnapshot): void {
  // Layer change: drop walk-then-interact so we don't auto-E at the wrong door/NPC
  if (lastInsideBuildingId !== undefined && lastInsideBuildingId !== s.you.insideBuildingId) {
    pendingInteract = null;
  }
  lastInsideBuildingId = s.you.insideBuildingId;

  if (snap && snap.you.wire !== s.you.wire) sfx.play("wire");
  if (s.mission?.instanced && s.you.insideBuildingId !== snap?.you.insideBuildingId) {
    // A previous payday can obscure the far side of a newly entered raid.
    notifyToasts.querySelectorAll(".loot,.loot-upgrade,.mission-complete").forEach(el => el.remove());
  }
  const flash = s.mission?.flash;
  if (flash && !snap?.mission?.flash) sfx.play("pin");
  if (flash?.stunned && !snap?.mission?.flash?.stunned) sfx.play("flashbang");
  if (flash?.earned && !snap?.mission?.flash?.earned) sfx.play("wire");
  snap = s;
  radio.sync(s);
  if (s.dialogue || s.shop || s.jobBoard || s.stash || s.memorialOpen || s.shootout || s.you.respawnIn != null) radio.close();
  if (pendingStyle) {
    const boss=myUnits().find(u=>u.isPlayerLeader);
    const elapsed=s.tick-pendingStyle.at;
    if(boss?.look && JSON.stringify(boss.look)===JSON.stringify(pendingStyle.look)) {
      pendingStyle=undefined;
      pushEvent(storeLook(myName,boss.look) ? "Boss style saved on this device." : "Boss style applied for this session.");
    } else if (elapsed>3*TICK_HZ) {
      pendingStyle=undefined;
      pushEvent("Couldn’t save your look. Open Boss style to retry.");
    } else if (pendingStyle.retry && elapsed>1.2*TICK_HZ) {
      // A second quick save can land inside the server’s one-second cooldown.
      pendingStyle.retry=false;
      socket.send({type:"settings.look",look:pendingStyle.look});
    }
  }
  view.applySnapshot(s);
  sfx.syncFromWorld(s);
  // Combat VFX SFX (visuals applied inside WorldView.applySnapshot)
  if (s.fx?.length) playCombatFxAudio(s.fx);
  // Music beds: explore (safe) ↔ action (war / instance / firefight hold)
  const combatFx =
    !!s.fx?.length ||
    s.you.action === "ASSASSINATE" ||
    s.you.action === "ENGAGING" ||
    s.you.action === "ALERT";
  music.syncFromWorld({
    inSafeZone: s.you.inSafeZone,
    instancedMission: !!s.shootout || !!s.mission?.instanced,
    shootout: !!s.shootout,
    clubTrack: s.you.insideBuildingId===DAYDREAM.id ? "marina" : s.you.clubTrack,
    districtId: s.you.insideBuildingId ? undefined : s.you.districtId,
    dialogue: !!s.dialogue,
    combatFx,
  });
  renderPosse();
  renderDialogue();
  renderShop();
  renderStash();
  renderJobBoard();
  renderMissionHud();
  renderContractStatus(snap);
  rex.sync(s);
  crewOrders.sync(s);
  recruits.sync(s);
  renderTutorialHud();
  renderPartyHud();
  updateActionBanner(s);
  updateInteriorPlaceHud(s);
  updateZoneObjective(s);
  if (!districtMapModal.classList.contains("hidden")) renderDistrictMap();
  memorialModal.classList.toggle("hidden", !s.memorialOpen);
  if (s.memorialOpen) renderMemorialWall();
  if (s.you.respawnIn != null && s.you.respawnIn > 0) {
    respawnOverlay.classList.remove("hidden");
    respawnCount.textContent = Math.ceil(s.you.respawnIn).toString();
  } else {
    respawnOverlay.classList.add("hidden");
  }
  const ride = s.units.find(u => u.posseId === s.you.posseId && u.ride)?.ride;
  parkRide.hidden = !ride;
  if (ride) {
    const seconds = Math.max(0, Math.ceil((ride.until - s.tick) / TICK_HZ));
    const label = `${ride.kind === "car" ? "CAR" : "BIKE"} · ${seconds}s   ${isCoarsePointer() ? "PARK" : "[E] PARK"}`;
    if (parkRide.textContent !== label) parkRide.textContent = label;
  }
  // Auto-complete click-to-interact using the server position.
  if (pendingInteract && view) {
    // Follow a walking pedestrian in short hops. Stop when the contact leaves the layer.
    if (pendingInteract.targetUnitId?.startsWith("ped_")) {
      const u=s.units.find(u=>u.id===pendingInteract?.targetUnitId);
      if (!u?.alive) { pendingInteract=null; return; }
      if (Math.hypot(u.x-pendingInteract.x,u.y-pendingInteract.y)>.9) {
        pendingInteract.x=u.x;
        pendingInteract.y=u.y;
        socket.send({type:"intent.move",x:u.x,y:u.y});
      }
    }
    const d = interactionDistance(pendingInteract.x, pendingInteract.y);
    // Slightly tighter than server (INTERACT_RANGE+0.55) so we don't fire one frame too early
    if (d <= (pendingInteract.targetUnitId || s.you.insideBuildingId ? INTERACT_RANGE + 0.35 : INTERACT_RANGE - 0.1)) {
      const { targetUnitId, exit, propId } = pendingInteract;
      pendingInteract = null;
      fireInteract(targetUnitId, exit, propId);
    }
  }
}

function weaponFireSfx(weapon: WeaponId, options?: SoundOptions): void {
  music.noteCombatActivity();
  if (weapon === "shotgun") sfx.play("shotgun", options);
  else if (weapon === "minigun") sfx.play("minigun", options);
  else if (weapon === "tommy") sfx.play("tommy", options);
  else if (weapon === "uzi") sfx.play("uzi", options);
  else if (weapon === "pipe") sfx.play("melee", options);
  else if (weapon === "switchblade") sfx.play("blade", options);
  else if (weapon === "flamethrower") sfx.play("flame", options);
  else if (weapon === "pistol") sfx.play("pistol", options);
  else sfx.play("gun", options);
}

function playCombatFxAudio(events: CombatFxEvent[]): void {
  if (!events.length) return;
  const leaderId = snap?.posses.find((p) => p.id === snap?.you.posseId)?.leaderId;
  const listener = snap?.units.find((u) => u.id === leaderId);
  // Cap concurrent one-shots per snapshot so auto-fire stays audible but not clipped
  let shots = 0;
  let hits = 0;
  for (const e of events) {
    const attack = e.kind === "shot" || e.kind === "melee" || e.kind === "flame";
    const dx = (attack ? e.x0 : e.x1) - (listener?.x ?? e.x0);
    const dy = (attack ? e.y0 : e.y1) - (listener?.y ?? e.y0);
    const sound: SoundOptions = { distance: Math.hypot(dx, dy), pan: (dx - dy) / 16 };
    if ((sound.distance ?? 0) > 32) continue;
    if (e.kind === "shot" || e.kind === "melee" || e.kind === "flame") {
      if (shots < 6) {
        weaponFireSfx(e.weapon, sound);
        shots++;
      }
    } else if (e.kind === "hit") {
      if (e.ignite) sfx.play("scream", sound);
      if (hits < 5) {
        sfx.play(e.crit ? "crit" : "hit", sound);
        hits++;
      }
    } else if (e.kind === "miss" || e.kind === "blocked") {
      sfx.play("miss", sound);
    } else if (e.kind === "death") {
      if (e.burnVictim) {
        sfx.play("scream", sound);
        sfx.play("burnDeath", sound);
      } else sfx.play("death", { ...sound, force: true });
    }
  }
}

const parkRide = document.getElementById("parkRide") as HTMLButtonElement;
parkRide.onclick = () => fireInteract(undefined, false, undefined, true);

function fireInteract(targetUnitId?: string, exit = false, propId?: string, park = false): void {
  if (!socket) return;
  keys.up = keys.down = keys.left = keys.right = false;
  keyMoving = false;
  pendingInteract = null;
  view?.clearLocalPrediction();
  socket.send({ type: "intent.dir", dx: 0, dy: 0 });
  socket.send({ type: "intent.stop" });
  if (park) {
    socket.send({ type: "intent.park" });
  } else if (propId) {
    socket.send({ type: "intent.interact", propId });
  } else if (exit) {
    socket.send({ type: "intent.exit" });
  } else if (targetUnitId) {
    socket.send({ type: "intent.interact", targetUnitId });
  } else {
    socket.send({ type: "intent.interact" });
  }
  sfx.play("ui");
}

/** Wait for the server position, since visual prediction can arrive ahead of it. */
function interactionDistance(x: number, y: number): number {
  const leaderId = snap?.posses.find((p) => p.id === snap?.you.posseId)?.leaderId;
  const leader = snap?.units.find((u) => u.id === leaderId);
  return leader ? Math.hypot(leader.x - x, leader.y - y) : Infinity;
}

/** Walk toward a world point, then interact when close enough. */
function clickInteractAt(x: number, y: number, targetUnitId?: string, exit = false, propId?: string): void {
  if (!socket?.connected || !view || !snap) return;
  keys.up = keys.down = keys.left = keys.right = false;
  if (keyMoving) {
    keyMoving = false;
    socket.send({ type: "intent.dir", dx: 0, dy: 0 });
  }
  const d = interactionDistance(x, y);
  // Server NPC talk range is INTERACT_RANGE+0.55 — fire only when safely inside it
  if (d <= (targetUnitId || snap.you.insideBuildingId ? INTERACT_RANGE + 0.35 : INTERACT_RANGE - 0.1)) {
    pendingInteract = null;
    fireInteract(targetUnitId, exit, propId);
    return;
  }
  pendingInteract = { x, y, targetUnitId, exit, propId };
  if (targetUnitId && snap.you.clubTrack && snap.units.find(u=>u.id===targetUnitId)?.dancerKey) {
    // Walk to the audience side of the stage. Measure talk range to the actual performer.
    x = Math.max(x,TWISTER.x+3.5);
    y = Math.max(y,TWISTER.y+3.5);
  }
  view.predictClickMove(x, y, !exit);
  socket.send({ type: "intent.move", x, y });
}

/** Screen WASD/arrows → world-space free movement vector (isometric camera). */
function worldDirFromKeys(): { wx: number; wy: number } {
  let wx = 0;
  let wy = 0;
  if (keys.up) {
    wx -= 1;
    wy -= 1;
  }
  if (keys.down) {
    wx += 1;
    wy += 1;
  }
  if (keys.left) {
    wx -= 1;
    wy += 1;
  }
  if (keys.right) {
    wx += 1;
    wy -= 1;
  }
  return { wx, wy };
}

function canKeyboardMove(): boolean {
  if (!snap || !socket?.connected || chatFocused || rex.open) return false;
  if (snap.dialogue || snap.shop || snap.stash || snap.jobBoard) return false;
  if (snap.you.respawnIn != null && snap.you.respawnIn > 0) return false;
  return true;
}

/** Shared free-move: local prediction every frame + throttled intent.dir resend. */
function applySteerVector(dx: number, dy: number, forceSend: boolean): void {
  if (!view || !canKeyboardMove()) return;
  pendingInteract = null;
  view.setLocalPrediction(dx, dy);
  const now = performance.now();
  if (forceSend || !keyMoving || now - lastKeyMoveSent >= DIR_RESEND_MS) {
    lastKeyMoveSent = now;
    keyMoving = true;
    socket.send({ type: "intent.dir", dx, dy });
  }
}

function clearSteer(): void {
  if (!keyMoving && joyWorldDx === 0 && joyWorldDy === 0) {
    return;
  }
  view?.clearLocalPrediction();
  if (keyMoving) {
    keyMoving = false;
    lastKeyMoveSent = performance.now();
    socket?.send({ type: "intent.dir", dx: 0, dy: 0 });
  }
}

/**
 * Instant local prediction + optional network send.
 * Joystick owns steer while captured — keyboard must NOT zero it out.
 */
function applyKeyboardSteer(forceSend: boolean): void {
  if (!view) return;

  // On-screen stick: hold direction continuously until release / dead zone
  if (joyActive) {
    if (!canKeyboardMove()) {
      // Dialogue/shop open — freeze but keep stick state so we resume on close
      if (keyMoving) {
        view.clearLocalPrediction();
        socket?.send({ type: "intent.dir", dx: 0, dy: 0 });
        keyMoving = false;
      }
      return;
    }
    if (joyWorldDx === 0 && joyWorldDy === 0) {
      clearSteer();
      return;
    }
    applySteerVector(joyWorldDx, joyWorldDy, forceSend);
    return;
  }

  if (!canKeyboardMove()) {
    if (keyMoving) {
      view.clearLocalPrediction();
      socket?.send({ type: "intent.dir", dx: 0, dy: 0 });
      keyMoving = false;
    }
    return;
  }

  const { wx, wy } = worldDirFromKeys();
  if (wx === 0 && wy === 0) {
    clearSteer();
    return;
  }

  const len = Math.hypot(wx, wy) || 1;
  applySteerVector(wx / len, wy / len, forceSend);
}

function setKeyFromCode(code: string, down: boolean): boolean {
  switch (code) {
    case "KeyW":
    case "ArrowUp":
      keys.up = down;
      return true;
    case "KeyS":
    case "ArrowDown":
      keys.down = down;
      return true;
    case "KeyA":
    case "ArrowLeft":
      keys.left = down;
      return true;
    case "KeyD":
    case "ArrowRight":
      keys.right = down;
      return true;
    default:
      return false;
  }
}

/**
 * Map screen directions to world axes for the fixed isometric camera.
 * worldToScreen: sx=(x-y)*tw/2, sy=(x+y)*th/2
 * - Screen up  => decrease x and y
 * - Screen down => increase x and y
 * - Screen left => decrease x, increase y
 * - Screen right => increase x, decrease y
 *
 * Prediction runs every frame; network intents are immediate on press
 * and re-sent at DIR_RESEND_MS while held.
 */
function keyboardMoveLoop(): void {
  requestAnimationFrame(keyboardMoveLoop);
  applyKeyboardSteer(false);
}

function updateRealmHud(realmId: string): void {
  myRealmId = realmId || DEFAULT_REALM_ID;
  if (realmHudLabel) {
    realmHudLabel.textContent = `REALM · ${realmLabel(myRealmId)}`;
  }
  if (settingsRealmLabel) {
    settingsRealmLabel.textContent = realmLabel(myRealmId);
  }
}

const SETTINGS_AUDIO_KEY = "lc_audio_v1";
const DISPLAY_NAME_KEY = "lc_display_name";

function loadDisplayName(): string {
  try {
    const n = localStorage.getItem(DISPLAY_NAME_KEY)?.trim() ?? "";
    return n.slice(0, 20);
  } catch {
    return "";
  }
}

function saveDisplayName(name: string): void {
  const n = name.trim().slice(0, 20);
  if (n.length < 2) return;
  try {
    localStorage.setItem(DISPLAY_NAME_KEY, n);
  } catch {
    /* ignore */
  }
}

function loadAudioPrefs(): void {
  try {
    const raw = localStorage.getItem(SETTINGS_AUDIO_KEY);
    if (!raw) return;
    const p = JSON.parse(raw) as { music?: boolean; sfx?: boolean; voice?: boolean };
    // Stored as "enabled" booleans
    if (typeof p.music === "boolean") music.setMuted(!p.music);
    if (typeof p.sfx === "boolean") sfx.setMuted(!p.sfx);
    if (typeof p.voice === "boolean") voice.setMuted(!p.voice);
  } catch {
    /* ignore */
  }
}

function saveAudioPrefs(): void {
  try {
    localStorage.setItem(
      SETTINGS_AUDIO_KEY,
      JSON.stringify({
        music: !music.isMuted(),
        sfx: !sfx.isMuted(),
        voice: !voice.isMuted(),
      }),
    );
  } catch {
    /* ignore */
  }
}

function syncSettingsForm(): void {
  const boss = selectedUnit() ?? myUnits().find((u) => u.isPlayerLeader || u.kind === "player");
  if (settingsNameInput) {
    settingsNameInput.value = boss?.name ?? myName ?? "";
  }
  if (settingsMusic) settingsMusic.checked = !music.isMuted();
  if (settingsSfx) settingsSfx.checked = !sfx.isMuted();
  if (settingsVoice) settingsVoice.checked = !voice.isMuted();
  if (settingsRealmLabel) settingsRealmLabel.textContent = realmLabel(myRealmId);
}

function openSettings(): void {
  radio.close();
  settingsModal.classList.remove("hidden");
  syncSettingsForm();
  sfx.play("ui");
}

function closeSettings(): void {
  settingsModal.classList.add("hidden");
}

function applyAudioFromForm(): void {
  if (settingsMusic) {
    music.setMuted(!settingsMusic.checked);
    if (settingsMusic.checked) {
      music.unlock();
    }
  }
  if (settingsSfx) sfx.setMuted(!settingsSfx.checked);
  if (settingsVoice) voice.setMuted(!settingsVoice.checked);
  saveAudioPrefs();
}

function submitRename(): void {
  if (!socket || !settingsNameInput) return;
  const name = settingsNameInput.value.trim();
  if (name.length < 2) {
    pushEvent("Name too short.");
    return;
  }
  socket.send({ type: "settings.rename", name });
  const look=savedLook(myName);
  if(look)storeLook(name,look);
  myName = name;
  saveDisplayName(name);
  if (nameInput) nameInput.value = name;
  sfx.play("ui");
  pushEvent(`Rename requested: ${name}`);
}

function inviteLinkForRealm(realmId: string): string {
  const url = new URL(location.href);
  url.search = "";
  url.hash = "";
  if (realmId && realmId !== DEFAULT_REALM_ID) {
    url.searchParams.set("realm", realmId);
  }
  return url.toString();
}

async function copyInviteLink(fromSettings = false): Promise<void> {
  const link = inviteLinkForRealm(myRealmId);
  try {
    await navigator.clipboard.writeText(link);
    pushEvent(`Invite link copied (${realmLabel(myRealmId)}).`);
    if (realmInviteBtn && !fromSettings) {
      const prev = realmInviteBtn.textContent;
      realmInviteBtn.textContent = "COPIED";
      window.setTimeout(() => {
        if (realmInviteBtn) realmInviteBtn.textContent = prev || "INVITE";
      }, 1600);
    }
    if (fromSettings && settingsInviteBtn) {
      const prev = settingsInviteBtn.textContent;
      settingsInviteBtn.textContent = "COPIED";
      window.setTimeout(() => {
        if (settingsInviteBtn) settingsInviteBtn.textContent = prev || "COPY INVITE LINK";
      }, 1600);
    }
  } catch {
    pushEvent(`Invite: ${link}`);
  }
}

async function startGame(): Promise<void> {
  loginEl.classList.add("hidden");
  gameEl.classList.remove("hidden");
  sfx.unlock();
  // Fade out title track, then start the long in-game bed
  music.enterGame();
  view = new WorldView(canvas);
  await view.init();

  socket = new GameSocket({
    onAuthOk: (_characterId, _posseId, realmId) => {
      pendingStyle=undefined;
      const look=savedLook(myName);
      if(look)socket.send({type:"settings.look",look});
      sfx.play("ui");
      updateRealmHud(realmId);
      const label = realmLabel(realmId);
      pushEvent(
        realmId === DEFAULT_REALM_ID
          ? "You're on the public streets. Dumpsters, corners, gyms — crime is a lifestyle."
          : `You're on the streets in realm "${label}". Share INVITE so friends land here.`,
      );
      window.dispatchEvent(new Event("resize"));
    },
    onAuthFail: (reason) => {
      loginError.textContent = reason;
      gameEl.classList.add("hidden");
      loginEl.classList.remove("hidden");
    },
    onSnapshot,
    onEvent: pushEvent,
    onChat: pushChat,
    onNotify: showNotify,
    onVoicePlay: (lineId) => {
      sfx.unlock();
      voice.play(lineId, { force: true });
    },
    onClose: () => {
      // The server removes this posse on disconnect. No input can be replayed.
      snap = null;
      pendingInteract = null;
      keys.up = keys.down = keys.left = keys.right = false;
      stopJoyMove();
      radio.reset();
      rex.close();
      sfx.stopWorld();
      if (!gameEl.classList.contains("hidden")) disconnected.showModal();
    },
  });

  socket.connect(myName, myRealmInput || undefined);
  bindInput();
  setChatCollapsed(isMobileLayout());
  document.body.classList.toggle("mobile-layout", isMobileLayout());
  setCrewCollapsed(isMobileLayout());
  if (typeof ResizeObserver !== "undefined") {
    const ro = new ResizeObserver(() => syncMobileHudTop());
    ro.observe(possePanel);
  }
  window.addEventListener("resize", () => syncMobileHudTop());
}

function bindInput(): void {
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  canvas.addEventListener("mouseleave", () => view?.clearHover());
  canvas.addEventListener("mousemove", (e) => {
    if (!view || !snap || isCoarsePointer()) return;
    const cursor = view.updateHover(e.clientX, e.clientY, rex.available);
    canvas.style.cursor = cursor;
  });

  canvas.addEventListener(
    "wheel",
    (e) => {
      if (!view) return;
      e.preventDefault();
      const amount = wheelZoom(e);
      if (amount) view.adjustZoom(amount);
    },
    { passive: false },
  );

  // Mouse (desktop) — skip synthetic mouse events after touch
  let lastTouchAt = 0;
  canvas.addEventListener("mousedown", (e) => {
    if (performance.now() - lastTouchAt < 500) return;
    if (e.button === 0) {
      handlePrimaryPointer(e.clientX, e.clientY, false);
    } else if (e.button === 2) {
      fireAttackAtClient(e.clientX, e.clientY);
    }
  });

  // Touch on map:
  //  - tap = Use (move/talk) or Attack (fire) depending on mode toggle
  //  - pinch = zoom
  //  - movement = dedicated joystick (not canvas drag)
  canvas.addEventListener(
    "touchstart",
    (e) => {
      lastTouchAt = performance.now();
      if (e.touches.length === 2) {
        touchStart = null;
        const a = e.touches[0]!;
        const b = e.touches[1]!;
        pinchStartDist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        pinchStartZoom = view?.getZoom() ?? 1;
        view?.setZoom(pinchStartZoom);
        return;
      }
      if (e.touches.length !== 1) {
        touchStart = null;
        return;
      }
      pinchStartDist = 0;
      const t = e.touches[0]!;
      touchStart = {
        x: t.clientX,
        y: t.clientY,
        t: performance.now(),
        id: t.identifier,
        cancelled: false,
      };
      view?.clearHover();
    },
    { passive: true },
  );

  canvas.addEventListener(
    "touchmove",
    (e) => {
      if (e.touches.length === 2 && view) {
        e.preventDefault();
        touchStart = null;
        const a = e.touches[0]!;
        const b = e.touches[1]!;
        const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        if (pinchStartDist > 8) {
          // Follow fingers directly. Rebase at the limits so reversing the
          // gesture is immediate even after stretching beyond the range.
          const requested = pinchStartZoom * dist / pinchStartDist;
          const applied = view.setZoom(requested);
          if (applied !== requested && dist > 8) {
            pinchStartDist = dist;
            pinchStartZoom = applied;
          }
        }
        return;
      }
      if (!touchStart || e.touches.length !== 1) return;
      const t = e.touches[0]!;
      const dist = Math.hypot(t.clientX - touchStart.x, t.clientY - touchStart.y);
      if (dist > TAP_SLOP_PX) touchStart.cancelled = true;
    },
    { passive: false },
  );

  canvas.addEventListener(
    "touchend",
    (e) => {
      if (e.touches.length >= 2) return;
      if (pinchStartDist > 0 && e.touches.length < 2) {
        pinchStartDist = 0;
      }
      if (!touchStart) return;
      const start = touchStart;
      const t =
        Array.from(e.changedTouches).find((c) => c.identifier === start.id) ??
        e.changedTouches[0];
      if (!t) {
        touchStart = null;
        return;
      }
      e.preventDefault();
      const dist = Math.hypot(t.clientX - start.x, t.clientY - start.y);
      if (!start.cancelled && dist < TAP_SLOP_PX * 2.5) {
        handlePrimaryPointer(t.clientX, t.clientY, mobileAttackMode);
      }
      touchStart = null;
    },
    { passive: false },
  );

  canvas.addEventListener("touchcancel", () => {
    touchStart = null;
    pinchStartDist = 0;
  });

  // Dedicated virtual joystick (hold + drag → intent.dir)
  bindMobileJoystick();

  // Mobile chrome: Chat · Use/Attack toggle · Settings
  mobMode?.addEventListener("click", (e) => {
    e.preventDefault();
    setMobileAttackMode(!mobileAttackMode);
    pushEvent(
      mobileAttackMode
        ? "Attack mode — every tap shoots. Joystick to move."
        : "Use mode — tap to walk, talk, open doors.",
    );
  });
  setMobileAttackMode(false);
  mobSettings?.addEventListener("click", (e) => {
    e.preventDefault();
    openSettings();
  });
  possePanelToggle.addEventListener("click", () => {
    setCrewCollapsed(!possePanel.classList.contains("collapsed"));
  });
  possePanel.addEventListener("scroll", () => {
    possePanel.classList.toggle("scrolled", possePanel.scrollTop > 0);
  });

  chatToggle?.addEventListener("click", (e) => {
    e.preventDefault();
    toggleChat();
  });
  mobChat?.addEventListener("click", (e) => {
    e.preventDefault();
    toggleChat();
  });

  // Start compact on phones and restore the desktop choice on return.
  let desktopChatCollapsed = false;
  window.matchMedia("(max-width: 900px)").addEventListener("change", (ev) => {
    if (ev.matches) desktopChatCollapsed = chatBox?.classList.contains("collapsed") ?? false;
    setChatCollapsed(ev.matches || desktopChatCollapsed);
  });

  // Browsers block audio until a gesture — unlock SFX; resume game bed if needed
  const unlockAudio = () => {
    sfx.unlock();
    music.unlock();
  };
  window.addEventListener("pointerdown", unlockAudio);
  window.addEventListener("keydown", unlockAudio);
  window.addEventListener("touchstart", unlockAudio, { passive: true });

  window.addEventListener("keydown", (e) => {
    // How-to-play guide owns arrows / Esc / Space while open
    if (disconnected.open || isOnboardOpen() || rex.open || recruits.open || goonProfileUnitId) return;
    if (crewEditorOpen && e.key!=="Escape" && e.code!=="KeyC") return;
    if (chatFocused) {
      if (e.key === "Escape") {
        chatInput.blur();
      }
      return;
    }
    // Typing in settings / confirm / any form field — never steal keys or close UI
    const ae = document.activeElement as HTMLElement | null;
    if ((ae?.id === "ratTapes" && e.key !== "Escape" && e.code !== "KeyB") ||
        (e.key === "Enter" && (ae?.id === "ratTune" || ae?.closest("#ratRadio")))) return;
    const typingInField =
      !!ae &&
      (ae.tagName === "INPUT" ||
        ae.tagName === "TEXTAREA" ||
        ae.isContentEditable);
    const settingsOpen = settingsModal && !settingsModal.classList.contains("hidden");
    if (typingInField || (settingsOpen && e.key !== "Escape")) {
      return;
    }
    if (!e.ctrlKey && !e.altKey && !e.metaKey && !e.repeat &&
        !snap?.dialogue && !snap?.shop && !snap?.stash && !snap?.jobBoard &&
        districtMapModal.classList.contains("hidden") && memorialModal.classList.contains("hidden") &&
        confirmModal.classList.contains("hidden")) {
      if (e.code === "KeyB" && !crewEditorOpen) {
        e.preventDefault();
        radio.toggle();
        return;
      }
      if (e.key === "Escape" && radio.open) {
        radio.close();
        return;
      }
      if (e.code === "KeyH" && !crewEditorOpen && view) {
        gameEl.classList.add("clean-view");
        view.setCleanView(true);
        return;
      }
      if (e.code === "KeyC") {
        crewEditorOpen ? closeCrewEditor() : openCrewEditor();
        return;
      }
      if (!crewEditorOpen && crewOrders.hotkey(e.code)) {
        e.preventDefault();
        return;
      }
    }
    if (setKeyFromCode(e.code, true)) {
      e.preventDefault();
      pendingInteract = null;
      // First frame of press: send + predict immediately (no 33ms wait)
      applyKeyboardSteer(true);
      return;
    }
    if (e.key === "Home" && view && !crewEditorOpen) {
      e.preventDefault();
      view.resetZoom();
      return;
    }
    // Zoom: +/= zoom in, - zoom out (scroll wheel also works). Slot 7 weapon via crew editor.
    if (e.key === "+" || e.key === "=" || e.code === "NumpadAdd") {
      e.preventDefault();
      view?.adjustZoom(0.1);
      return;
    }
    if (e.key === "-" || e.key === "_" || e.code === "NumpadSubtract") {
      e.preventDefault();
      view?.adjustZoom(-0.1);
      return;
    }
    if (e.key === "Enter") {
      if (ae === mobChat || ae === chatToggle || ae === possePanelToggle || ae?.matches(".panel-close")) return;
      e.preventDefault();
      focusChat();
      return;
    }
    if (e.key === "e" || e.key === "E") {
      pendingInteract = null;
      if (!e.repeat) fireInteract(undefined, false, undefined, !parkRide.hidden);
    }
    if (e.key === "Escape") {
      if (settingsOpen) {
        closeSettings();
        return;
      }
      if (crewEditorOpen) {
        closeCrewEditor();
        return;
      }
      if (snap?.dialogue) socket.send({ type: "dialogue.close" });
      if (snap?.shop) socket.send({ type: "shop.close" });
      if (snap?.stash) socket.send({ type: "stash.close" });
      if (snap?.jobBoard) socket.send({ type: "jobBoard.close" });
      if (!districtMapModal.classList.contains("hidden")) closeDistrictMap();
      if (!memorialModal.classList.contains("hidden")) closeMemorialWall();
    }
    if (e.key === "m" || e.key === "M") {
      if (!chatFocused && !snap?.dialogue && !snap?.shop && !snap?.stash && !snap?.jobBoard) {
        e.preventDefault();
        if (districtMapModal.classList.contains("hidden")) openDistrictMap();
        else closeDistrictMap();
      }
    }
    if (e.key === "v" || e.key === "V") {
      if (!chatFocused && !snap?.dialogue && !snap?.shop && !snap?.stash && !snap?.jobBoard) {
        e.preventDefault();
        if (memorialModal.classList.contains("hidden")) openMemorialWall();
        else closeMemorialWall();
      }
    }
    // Syndicate-style: number row 5–0 / - for weapon slots when unit selected
    if (!crewEditorOpen && !snap?.dialogue && !snap?.shop && !snap?.stash && !snap?.jobBoard) {
      const wepKeys: Record<string, number> = {
        Digit5: 0,
        Digit6: 1,
        Digit7: 2,
        Digit8: 3,
        Digit9: 4,
        Digit0: 5,
        // Minus reserved for zoom out; equip via crew editor / click bar
      };
      if (e.code in wepKeys) {
        const u = selectedUnit();
        if (u) {
          const id = WEAPON_BAR_ORDER[wepKeys[e.code]!]!;
          if ((u.ownedWeapons ?? []).includes(id)) {
            socket.send({ type: "posse.setWeapon", unitId: u.id, weaponId: id });
          }
        }
      }
    }
    if (e.key >= "1" && e.key <= "4") {
      const units = myUnits();
      const u = units[Number(e.key) - 1];
      if (u) socket.send({ type: "intent.select", unitId: u.id });
    }
  });

  const restoreHud = () => {
    if(!gameEl.classList.contains("clean-view")) return;
    gameEl.classList.remove("clean-view");
    view?.setCleanView(false);
  };
  window.addEventListener("keyup", (e) => { if(e.code==="KeyH") restoreHud(); },true);
  window.addEventListener("blur",restoreHud);
  window.addEventListener("keyup", (e) => {
    if (setKeyFromCode(e.code, false)) {
      e.preventDefault();
      applyKeyboardSteer(true);
    }
  });

  window.addEventListener("blur", () => {
    keys.up = keys.down = keys.left = keys.right = false;
    if (joyActive) stopJoyMove();
    else if (keyMoving) {
      keyMoving = false;
      view?.clearLocalPrediction();
      socket?.send({ type: "intent.dir", dx: 0, dy: 0 });
    }
  });

  requestAnimationFrame(keyboardMoveLoop);

  chatInput.addEventListener("focus", () => {
    chatFocused = true;
    chatLog.scrollTop = chatLog.scrollHeight;
  });
  chatInput.addEventListener("blur", () => {
    chatFocused = false;
  });

  chatForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = chatInput.value.trim();
    if (text) {
      const lower = text.toLowerCase();
      const partyPrefixed = lower.startsWith("/p ") || lower.startsWith("/party ");
      socket.send({
        type: "chat",
        text,
        ...(partyPrefixed ? { channel: "party" as const } : {}),
      });
      chatInput.value = "";
    }
    chatInput.blur();
  });

  partyHudToggle?.addEventListener("click", () => {
    setPartyPanelOpen(!partyPanelOpen);
  });
  partyLeaveBtn?.addEventListener("click", () => {
    void showConfirm({
      kicker: "PARTY",
      title: "Leave the party?",
      body: "You'll lose shared jobs and party chat. They'll manage without you. Probably.",
      okLabel: "LEAVE",
      cancelLabel: "STAY",
      danger: true,
    }).then((ok) => {
      if (ok) socket?.send({ type: "party.leave" });
    });
  });
  partyInviteBanner?.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    const act = t.closest("[data-party-act]")?.getAttribute("data-party-act");
    if (act === "accept") socket.send({ type: "party.accept" });
    if (act === "decline") socket.send({ type: "party.decline" });
  });
  partyRoster?.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    const kickId = t.closest("[data-party-kick]")?.getAttribute("data-party-kick");
    if (!kickId) return;
    const row = t.closest(".party-row");
    const nameEl = row?.querySelector(".pname");
    const who = nameEl?.textContent?.replace(/\s*LEAD\s*/i, "").trim() || "this goon";
    void showConfirm({
      kicker: "PARTY",
      title: `Kick ${who}?`,
      body: "They're out of the van. Shared jobs stay with whoever's left. No refunds on friendship.",
      okLabel: "KICK",
      cancelLabel: "NEVER MIND",
      danger: true,
    }).then((ok) => {
      if (ok) socket?.send({ type: "party.kick", posseId: kickId });
    });
  });
  partyPresence?.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    const name = t.closest("[data-party-invite]")?.getAttribute("data-party-invite");
    if (name) socket.send({ type: "party.invite", targetName: name });
  });

  const closeDialogue = () => socket.send({ type: "dialogue.close" });
  dlgClose.addEventListener("click", closeDialogue);
  $("dialogueClose").addEventListener("click", closeDialogue);
  shopClose.addEventListener("click", () => socket.send({ type: "shop.close" }));
  stashClose.addEventListener("click", () => socket.send({ type: "stash.close" }));
  stashDepositAllCash.addEventListener("click", () =>
    socket.send({ type: "stash.depositCash", amount: 0 }),
  );
  stashDepositHalfCash.addEventListener("click", () => {
    const pocket = snap?.stash?.pocketCash ?? snap?.you.cash ?? 0;
    const half = Math.floor(pocket / 2);
    if (half > 0) socket.send({ type: "stash.depositCash", amount: half });
  });
  stashWithdrawAllCash.addEventListener("click", () =>
    socket.send({ type: "stash.withdrawCash", amount: 0 }),
  );
  stashWithdrawHalfCash.addEventListener("click", () => {
    const banked = snap?.stash?.cash ?? snap?.you.stashCash ?? 0;
    const half = Math.floor(banked / 2);
    if (half > 0) socket.send({ type: "stash.withdrawCash", amount: half });
  });
  stashDepositLoadout.addEventListener("click", () => {
    const unitId = selectedUnit()?.id ?? snap?.you.selectedUnitId;
    if (unitId) socket.send({ type: "stash.depositAll", unitId });
  });
  stashCarried.addEventListener("click", onStashClick);
  stashStored.addEventListener("click", onStashClick);
  stashUnitRow.addEventListener("click", (e) => {
    const btn = (e.target as HTMLElement).closest("button[data-select-unit]") as HTMLButtonElement | null;
    if (!btn?.dataset.selectUnit || !socket) return;
    socket.send({ type: "intent.select", unitId: btn.dataset.selectUnit });
  });
  stashModal.addEventListener("click", (e) => {
    if (e.target === stashModal) socket.send({ type: "stash.close" });
  });
  jobBoardClose.addEventListener("click", () => socket.send({ type: "jobBoard.close" }));
  $("missionOrders").addEventListener("click", event => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>("button[data-order]");
    const m = snap?.mission;
    if (!button || !m || !snap || snap.you.respawnIn || !socket?.connected) return;
    const order = button.dataset.order;
    const vault = m.vault;
    if (order === "flash" && m.flashAim) {
      socket.send({ type: "mission.flash", targetId: m.flashAim.targetId });
      return;
    }
    if (order === "digit" && vault?.stage === "choice" && vault.near) {
      socket.send({ type: "mission.vault", digit: Number(button.dataset.digit), index: vault.entered });
      sfx.play("ui");
      return;
    }
    pendingInteract = null;
    keys.up = keys.down = keys.left = keys.right = false;
    clearSteer();
    sfx.play("route");
    if (order === "fire" && m.targetUnitId) {
      socket.send({ type: "intent.fire", targetId: m.targetUnitId });
      return;
    }
    const x = order === "vault" ? vault?.x : m.hintX;
    const y = order === "vault" ? vault?.y : m.hintY;
    if (x == null || y == null) return;
    if (order === "exit" || order === "interact") {
      clickInteractAt(x, y, undefined, order === "exit");
    } else {
      view.predictClickMove(x, y);
      socket.send({ type: "intent.move", x, y });
    }
  });
  missionAbandon.addEventListener("click", () => {
    void showConfirm({
      kicker: "JOB",
      title: "Abandon this job?",
      body: "No pay, no glory. Rita will remember. Briefly.",
      okLabel: "ABANDON",
      cancelLabel: "KEEP WORKING",
      danger: true,
    }).then((ok) => {
      if (ok) socket?.send({ type: "mission.abandon" });
    });
  });
  tutorialSkip.addEventListener("click", () => {
    if (tutorialHud.classList.contains("on-wire") && snap) {
      tuckedStage = snap.you.wire;
      renderTutorialHud();
      return;
    }
    void showConfirm({
      kicker: "TUTORIAL",
      title: "Skip the first-session guide?",
      body: "You can still find Rita in the bar. The streets won't hold your hand.",
      okLabel: "SKIP GUIDE",
      cancelLabel: "KEEP LEARNING",
      danger: true,
    }).then((ok) => {
      if (ok) socket?.send({ type: "tutorial.skip" });
    });
  });
  confirmCancel.addEventListener("click", () => closeConfirm(false));
  confirmOk.addEventListener("click", () => closeConfirm(true));
  confirmModal.addEventListener("click", (e) => {
    if (e.target === confirmModal) closeConfirm(false);
  });
  minimapBtn.addEventListener("click", () => openDistrictMap());
  districtMapClose.addEventListener("click", () => closeDistrictMap());
  districtMapModal.addEventListener("click", (e) => {
    if (e.target === districtMapModal) closeDistrictMap();
  });
  memorialClose.addEventListener("click", () => closeMemorialWall());
  memorialModal.addEventListener("click", (e) => {
    if (e.target === memorialModal) closeMemorialWall();
  });

  // Event delegation — survives re-renders and only wires once
  shopWeapons.addEventListener("click", onShopClick);
  shopArmor.addEventListener("click", onShopClick);
  shopUpgrades.addEventListener("click", onShopClick);
  shopBuyerRow.addEventListener("click", onShopClick);
  shopModal.addEventListener("click", (e) => {
    if (e.target === shopModal) socket.send({ type: "shop.close" });
  });
  jobBoardModal.addEventListener("click", (e) => {
    if (e.target === jobBoardModal) {
      socket.send({ type: "jobBoard.close" });
      return;
    }
    const btn = (e.target as HTMLElement).closest("button[data-mission-id]") as HTMLButtonElement | null;
    if (btn?.dataset.missionId) {
      e.preventDefault();
      socket.send({ type: "jobBoard.accept", missionId: btn.dataset.missionId });
    }
  });

  weaponBar.addEventListener("click", onEquipBarClick);
  armorBar.addEventListener("click", onEquipBarClick);
  crewWeaponBar.addEventListener("click", onEquipBarClick);
  crewArmorBar.addEventListener("click", onEquipBarClick);
  for (const button of autoUpgradeButtons) {
    button.addEventListener("keydown", event => {
      // Let the focused switch handle Enter before the chat shortcut.
      if (event.key === "Enter") event.stopPropagation();
    });
    button.addEventListener("click", () => {
      if (snap?.you.autoUpgrade == null) return;
      socket.send({ type: "posse.autoUpgrade", enabled: !snap.you.autoUpgrade });
      sfx.play("ui");
    });
  }

  openFullEditor.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    openCrewEditor();
  });
  crewEditorClose.addEventListener("click", () => closeCrewEditor());
  crewEditorModal.addEventListener("click", (e) => {
    if (e.target === crewEditorModal) closeCrewEditor();
  });

  goonProfileClose.addEventListener("click", () => closeGoonProfile());
  goonProfileModal.addEventListener("click", (e) => {
    if (e.target === goonProfileModal) closeGoonProfile();
  });
  goonProfileSelect.addEventListener("click", () => {
    if (!goonProfileUnitId || !socket) return;
    socket.send({ type: "intent.select", unitId: goonProfileUnitId });
    sfx.play("ui");
    closeGoonProfile();
  });
  $("profileStyle").addEventListener("click",()=>{
    closeGoonProfile();
    openCrewEditor();
    bossStyle.show("style");
  });
  goonProfileLoadout.addEventListener("click", () => {
    if (!goonProfileUnitId || !socket) return;
    socket.send({ type: "intent.select", unitId: goonProfileUnitId });
    closeGoonProfile();
    openCrewEditor();
    bossStyle.show("kit");
  });

  settingsBtnDesktop?.addEventListener("click", (e) => {
    e.preventDefault();
    openSettings();
  });
  settingsClose?.addEventListener("click", () => closeSettings());
  settingsModal?.addEventListener("click", (e) => {
    // Only backdrop — not clicks on the card / inputs
    if (e.target === settingsModal) closeSettings();
  });
  settingsModal?.querySelector(".settings-card")?.addEventListener("click", (e) => {
    e.stopPropagation();
  });
  settingsMusic?.addEventListener("change", () => applyAudioFromForm());
  settingsSfx?.addEventListener("change", () => applyAudioFromForm());
  settingsVoice?.addEventListener("change", () => applyAudioFromForm());
  settingsRenameBtn?.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    submitRename();
  });
  settingsNameInput?.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.key === "Enter") {
      e.preventDefault();
      submitRename();
    }
  });
  settingsNameInput?.addEventListener("keyup", (e) => e.stopPropagation());
  settingsNameInput?.addEventListener("keypress", (e) => e.stopPropagation());
  settingsInviteBtn?.addEventListener("click", () => {
    void copyInviteLink(true);
  });
  settingsHowToBtn?.addEventListener("click", () => {
    closeSettings();
    openOnboard(false);
  });
  settingsFullscreenBtn?.addEventListener("click", () => {
    void toggleFullscreen();
  });

  window.addEventListener("keydown", (e) => {
    if (disconnected.open || e.key !== "Escape") return;
    // Don't fight the game keydown handler for Escape when typing
    const ae = document.activeElement as HTMLElement | null;
    if (ae && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA" || ae.isContentEditable)) {
      // Still allow Esc to close settings while focused in rename field
      if (settingsModal && !settingsModal.classList.contains("hidden")) {
        e.preventDefault();
        (ae as HTMLElement).blur();
        closeSettings();
      }
      return;
    }
    if (confirmResolve) {
      e.preventDefault();
      closeConfirm(false);
      return;
    }
    if (goonProfileUnitId) {
      e.preventDefault();
      closeGoonProfile();
      return;
    }
    if (settingsModal && !settingsModal.classList.contains("hidden")) {
      e.preventDefault();
      closeSettings();
    }
  });
}

/* ——— Onboarding wizard ——— */
const ONBOARD_KEY = "lc_onboard_v1";

type OnboardStep = {
  title: string;
  text: string;
  bullets: string[];
  art: string;
};

const ONBOARD_STEPS: OnboardStep[] = [
  {
    title: "Welcome to Skidrow",
    text: "Loose Cannon is a crime-city posse game: recruit muscle, gear up, and survive rival gangs. The city is split into districts — press M for the map.",
    bullets: [
      "Safe Downtown (PvE) — shops, bars, recruit. No murders.",
      "War Zone (PvP) — south of the red line. Rival posses shoot back.",
      "Deep war, docks, and neon edge unlock with street rep.",
    ],
    art: "/art/splash.jpg?v=3",
  },
  {
    title: "Build your posse",
    text: "Talk to street NPCs and bar muscle. Hire them, equip better iron, and keep the boss in the middle of the pack.",
    bullets: [
      "E / Use — doors, shops, talk, recruit.",
      "Random street hires are equally likely to be women or men.",
      "Boss goes DOWNED if bodyguards still stand — they cover you until the wipe.",
    ],
    art: "/art/gangster-female.jpg",
  },
  {
    title: "Move & fight",
    text: "Walk the block, pick fights carefully, and loot better gear when you wipe a crew.",
    bullets: [
      "WASD or click to move. Right-click to attack-move. Use 1–4 for crew and 5–0 for weapons.",
      "On mobile, move with the joystick, tap to Use or Attack, and pinch to zoom.",
      "Street gear and pocket cash go to the killers on wipe — stash the rest at the Crash Pad.",
    ],
    art: "/art/combat-scene.jpg",
  },
  {
    title: "The nightlife",
    text: "Bars, pawn shops, gun counters, and neon clubs keep the city alive. Charm the staff — or just buy their inventory.",
    bullets: [
      "Interiors open as a full room view (outside is hidden).",
      "Bartenders, fixers, and dealers have their own deals.",
      "Cash is king. Don't die broke.",
    ],
    art: "/art/bartender-female.jpg",
  },
  {
    title: "You're ready",
    text: "After you join, a short first-session guide walks you through the bar, a hire, Rita's job book, your first contract, and banking loot at the Crash Pad. Skip anytime.",
    bullets: [
      "Name → The Rusty Nail → hire Vince's meat → Rita Fix → take a job → Crash Pad stash.",
      "Crash Pad (west green roof): E inside, walk in, E to open stash. Pocket cash dies on wipe — house cash does not.",
      "Proximity chat for nearby players. Good luck, boss.",
    ],
    art: "/art/splash.jpg",
  },
];

let onboardStep = 0;
let onboardThenJoin = false;

const onboardEl = document.getElementById("onboard") as HTMLElement | null;
const onboardCard = document.getElementById("onboardCard") as HTMLElement | null;
const onboardTitle = document.getElementById("onboardTitle");
const onboardText = document.getElementById("onboardText");
const onboardBullets = document.getElementById("onboardBullets");
const onboardArtWrap = document.getElementById("onboardArtWrap") as HTMLElement | null;
const onboardArt = document.getElementById("onboardArt") as HTMLImageElement | null;
const onboardArtBg = document.getElementById("onboardArtBg") as HTMLImageElement | null;
const onboardProgress = document.getElementById("onboardProgress");
const onboardNext = document.getElementById("onboardNext") as HTMLButtonElement | null;
const onboardBack = document.getElementById("onboardBack") as HTMLButtonElement | null;
const onboardSkip = document.getElementById("onboardSkip") as HTMLButtonElement | null;
const howToPlayBtn = document.getElementById("howToPlayBtn");

/** Tag art wrap for optional CSS hooks (layout no longer depends on it). */
function syncOnboardArtAspect(img: HTMLImageElement): void {
  if (!onboardArtWrap) return;
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  if (!w || !h) {
    onboardArtWrap.dataset.ar = "wide";
    return;
  }
  const ar = w / h;
  onboardArtWrap.dataset.ar = ar >= 1.25 ? "wide" : ar <= 0.9 ? "tall" : "square";
}

function setOnboardArt(src: string): void {
  if (onboardArtBg) onboardArtBg.src = src;
  if (!onboardArt) return;
  const apply = () => syncOnboardArtAspect(onboardArt!);
  onboardArt.onload = apply;
  onboardArt.src = src;
  if (onboardArt.complete && onboardArt.naturalWidth > 0) apply();
}

function isOnboardOpen(): boolean {
  return !!onboardEl && !onboardEl.classList.contains("hidden");
}

function renderOnboard(): void {
  const step = ONBOARD_STEPS[onboardStep];
  if (!step || !onboardEl) return;
  if (onboardTitle) onboardTitle.textContent = step.title;
  if (onboardText) onboardText.textContent = step.text;
  setOnboardArt(step.art);
  if (onboardBullets) {
    onboardBullets.innerHTML = step.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("");
  }
  if (onboardProgress) {
    onboardProgress.innerHTML = ONBOARD_STEPS.map(
      (_, i) => `<span class="${i <= onboardStep ? "on" : ""}"></span>`,
    ).join("");
  }
  if (onboardBack) {
    onboardBack.disabled = onboardStep === 0;
  }
  if (onboardNext) {
    onboardNext.textContent = onboardStep >= ONBOARD_STEPS.length - 1 ? "Let's go" : "Next";
  }
}

function openOnboard(thenJoin: boolean): void {
  onboardThenJoin = thenJoin;
  onboardStep = 0;
  loginEl.inert = true;
  onboardEl?.classList.remove("hidden");
  renderOnboard();
  onboardNext?.focus();
  sfx.play("ui");
}

function closeOnboard(markDone: boolean): void {
  if (!isOnboardOpen()) return;
  onboardEl?.classList.add("hidden");
  loginEl.inert = false;
  if (markDone) {
    try {
      localStorage.setItem(ONBOARD_KEY, "1");
    } catch {
      /* ignore */
    }
  }
  if (onboardThenJoin) {
    onboardThenJoin = false;
    void startGame();
  } else if (!loginEl.classList.contains("hidden")) {
    howToPlayBtn?.focus();
  }
}

function finishOnboardStep(): void {
  if (onboardStep >= ONBOARD_STEPS.length - 1) {
    closeOnboard(true);
    return;
  }
  onboardStep += 1;
  renderOnboard();
  sfx.play("ui");
}

function onboardGoBack(): void {
  if (onboardStep <= 0) return;
  onboardStep -= 1;
  renderOnboard();
  sfx.play("ui");
}

joinBtn.addEventListener("click", () => {
  myName = nameInput.value.trim() || "Thug";
  myRealmInput = realmInput?.value.trim() ?? "";
  saveDisplayName(myName);
  loginError.textContent = "";
  let seen = false;
  try {
    seen = localStorage.getItem(ONBOARD_KEY) === "1";
  } catch {
    seen = false;
  }
  if (!seen) {
    openOnboard(true);
    return;
  }
  void startGame();
});

howToPlayBtn?.addEventListener("click", () => {
  openOnboard(false);
});

onboardNext?.addEventListener("click", () => finishOnboardStep());
onboardBack?.addEventListener("click", () => onboardGoBack());
onboardSkip?.addEventListener("click", () => closeOnboard(true));

// Desktop: arrow keys / space / enter / escape while guide is open
window.addEventListener("keydown", (e) => {
  if (!isOnboardOpen()) return;
  const t = e.target as HTMLElement | null;
  if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
  if (t instanceof HTMLButtonElement && (e.key === " " || e.key === "Enter")) return;

  if (e.key === "ArrowRight" || e.key === "ArrowDown" || e.key === " " || e.key === "Enter") {
    e.preventDefault();
    finishOnboardStep();
    return;
  }
  if (e.key === "ArrowLeft" || e.key === "ArrowUp" || e.key === "Backspace") {
    e.preventDefault();
    onboardGoBack();
    return;
  }
  if (e.key === "Escape") {
    e.preventDefault();
    closeOnboard(true);
  }
});

// Mobile: horizontal swipe on the guide card
{
  let touchStartX = 0;
  let touchStartY = 0;
  let tracking = false;
  const SWIPE_MIN = 48;

  const onTouchStart = (e: TouchEvent) => {
    if (!isOnboardOpen() || e.touches.length !== 1) return;
    const t = e.touches[0]!;
    touchStartX = t.clientX;
    touchStartY = t.clientY;
    tracking = true;
  };
  const onTouchEnd = (e: TouchEvent) => {
    if (!tracking || !isOnboardOpen()) return;
    tracking = false;
    const t = e.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - touchStartX;
    const dy = t.clientY - touchStartY;
    if (Math.abs(dx) < SWIPE_MIN || Math.abs(dx) < Math.abs(dy) * 1.15) return;
    // Swipe left → next, swipe right → back
    if (dx < 0) finishOnboardStep();
    else onboardGoBack();
  };
  const onTouchCancel = () => {
    tracking = false;
  };

  const swipeTarget = onboardCard ?? onboardEl;
  swipeTarget?.addEventListener("touchstart", onTouchStart, { passive: true });
  swipeTarget?.addEventListener("touchend", onTouchEnd, { passive: true });
  swipeTarget?.addEventListener("touchcancel", onTouchCancel, { passive: true });
}

for (const input of [nameInput, realmInput]) {
  input.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || e.isComposing) return;
    // Focus moves to Next on first join. Don't activate it with the same Enter.
    e.preventDefault();
    joinBtn.click();
  });
}
realmInviteBtn?.addEventListener("click", () => {
  void copyInviteLink(false);
});

// Audio prefs before first play
loadAudioPrefs();

// PWA installability + fullscreen chrome
registerServiceWorker();
syncFullscreenButtons();
document.addEventListener("fullscreenchange", syncFullscreenButtons);
document.addEventListener("webkitfullscreenchange", syncFullscreenButtons as EventListener);
loginFullscreenBtn?.addEventListener("click", () => {
  void toggleFullscreen();
});

// Title music on splash: start as soon as the browser allows (first click/key/tap on login)
const unlockTitleMusic = () => {
  sfx.unlock();
  music.unlock(); // idle → rain-city-ledger
};
window.addEventListener("pointerdown", unlockTitleMusic, { passive: true });
window.addEventListener("keydown", unlockTitleMusic);
window.addEventListener("touchstart", unlockTitleMusic, { passive: true });
document.addEventListener("visibilitychange", () => {
  if (document.hidden) voice.stop();
});

// Prefill login: localStorage name, then ?name= / ?realm= overrides (invite links)
try {
  const saved = loadDisplayName();
  if (saved && nameInput) nameInput.value = saved;
  const params = new URLSearchParams(location.search);
  const qName = params.get("name");
  const qRealm = params.get("realm");
  if (qName && nameInput) nameInput.value = qName.slice(0, 20);
  if (qRealm && realmInput) realmInput.value = qRealm.slice(0, 32);
} catch {
  /* ignore */
}

// Event log: show on hover, fade when idle; click/tap toggles pin (readable mid-fight)
let lastEventLogToggleAt = 0;
function toggleEventLogPin(): void {
  const now = performance.now();
  if (now - lastEventLogToggleAt < 450) return; // ignore synthetic click after touch
  lastEventLogToggleAt = now;
  setEventLogPinned(!eventLogPinned);
}
eventLog.addEventListener("mouseenter", () => {
  eventLog.classList.add("visible");
  eventLog.classList.remove("faded");
  if (eventPanelFadeTimer != null) window.clearTimeout(eventPanelFadeTimer);
});
eventLog.addEventListener("mouseleave", () => {
  if (!eventLogPinned) bumpEventLogVisible();
});
eventLog.addEventListener("click", (e) => {
  e.stopPropagation();
  toggleEventLogPin();
});
// Touch: pin open so the log stays readable without hover
eventLog.addEventListener(
  "touchend",
  (e) => {
    e.stopPropagation();
    toggleEventLogPin();
  },
  { passive: true },
);

if (!isCoarsePointer()) nameInput.focus();
