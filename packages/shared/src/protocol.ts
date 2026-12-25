import type { DayPhase, WeatherKind } from "./lighting.js";
import type { CrewOrders, RaidFlash, Trade } from "./crew.js";
import type { BossLook } from "./appearance.js";
import type { CrewPortrait } from "./portraits.js";
import type { NamedPortrait } from "./recruits.js";
import type { ContractRank, MissionId } from "./missions.js";
import type { WireStage } from "./wire.js";
import type { ArmorId, UpgradeId, WeaponId } from "./weapons.js";

export type TileType =
  | "grass"
  | "road"
  | "sidewalk"
  | "parking"
  | "wall"
  | "floor"
  | "door"
  | "bar"
  | "shop"
  | "hospital"
  | "gym"
  | "void";

export interface Vec2 {
  x: number;
  y: number;
}

export interface UnitStats {
  aim: number;
  guts: number;
  muscle: number;
  brains: number;
  speed: number;
  maxHealth: number;
}

export interface UnitPublic {
  burning?: boolean;
  id: string;
  name: string;
  kind: "player" | "goon" | "npc" | "ai_boss" | "ai_goon";
  ownerId: string | null;
  posseId: string;
  x: number;
  y: number;
  health: number;
  maxHealth: number;
  weapon: WeaponId;
  armor: ArmorId;
  stats: UnitStats;
  facing: number; // 0-7
  /** Timed street vehicle. Only the driver carries this in snapshots. */
  ride?: { id: string; kind: "car" | "motorcycle"; until: number };
  /** Next turns of your own leader's active walk order. */
  route?: Array<{ x: number; y: number }>;
  alive: boolean;
  isPlayerLeader?: boolean;
  /** Boss is too hurt to fight but still "alive" while goons cover him */
  incapacitated?: boolean;
  /** Presentation / portrait. Random street profiles use even odds. */
  gender?: "male" | "female";
  portrait?: CrewPortrait;
  look?: BossLook;
  /** Present for your own posse units */
  ownedWeapons?: WeaponId[];
  trade?: Trade;
  takedowns?: number;
  ownedArmors?: ArmorId[];
  /**
   * Rounds remaining per limited weapon (own posse only).
   * Melee + pistol are unlimited and omit keys; missing limited key = 0.
   */
  weaponAmmo?: Partial<Record<WeaponId, number>>;
  /** NPC spawn role (bartender, dancer, …) for client presentation */
  npcRole?: string;
  /**
   * Gentleman's club tip stage for this viewer (0 = clothed … max 2 = most skin).
   * Only set for dancer NPCs.
   */
  revealStage?: number;
  /** Stable performer art key. */
  dancerKey?: string;
  /**
   * AI combat role for hostiles (shooter / rusher / coward).
   * Client uses for badges + readability; server is authoritative for behavior.
   */
  aiRole?: "shooter" | "rusher" | "coward";
}

export interface PossePublic {
  id: string;
  name: string;
  leaderId: string;
  isPlayer: boolean;
  hostile: boolean;
  cash?: number;
  color: number;
}

export interface BuildingPublic {
  id: string;
  name: string;
  kind: string;
  doorX: number;
  doorY: number;
  interiorId: string;
  blurb?: string;
  /** Exterior footprint for 3D isometric drawing */
  ex0?: number;
  ey0?: number;
  ex1?: number;
  ey1?: number;
  /** Interior tile bounds (inclusive) — client uses these for full indoor view */
  ix0?: number;
  iy0?: number;
  ix1?: number;
  iy1?: number;
  exitX?: number;
  exitY?: number;
  stories?: number;
  wallColor?: number;
  roofColor?: number;
  accentColor?: number;
}

export interface PropPublic {
  id: string;
  kind: string;
  x: number;
  y: number;
  label?: string;
  /** Seconds until this prop can be hustled again (0/omit = ready). Realm-wide CD. */
  readyIn?: number;
}

export interface ChatLine {
  id: string;
  from: string;
  text: string;
  t: number;
  system?: boolean;
  /** Default proximity when omitted; party chat only to party members */
  channel?: "proximity" | "party";
}

/** One member of a player party (same realm) */
export interface PartyMemberPublic {
  posseId: string;
  name: string;
  isLeader: boolean;
  /** Active job title, if any */
  missionTitle?: string;
}

/** Your party roster (null when solo) */
export interface PartyState {
  id: string;
  leaderPosseId: string;
  isLeader: boolean;
  members: PartyMemberPublic[];
}

/** Pending invite to join someone's party */
export interface PartyInvitePublic {
  fromPosseId: string;
  fromName: string;
  partyId: string;
}

/** Online players in this realm (hub presence) */
export interface PresenceEntry {
  posseId: string;
  name: string;
  /** District / interior short label */
  where: string;
  inParty: boolean;
  isSelf?: boolean;
}

export interface DialogueChoice {
  id: string;
  label: string;
  tone: "smooth" | "business" | "threaten" | "insult";
}

/** A nonlethal club bout. Move IDs are scoped to the current exchange. */
export interface BarFight {
  you:number;
  opponent:number;
  windup:"hook" | "jab" | "rush";
  landed?:boolean;
}

export interface DialogueState {
  guest?:boolean;
  brawl?:BarFight;
  npcId: string;
  npcName: string;
  text: string;
  choices: DialogueChoice[];
  /** Only set in this crew's private Last Resort suite. */
  room12?: boolean;
  /** Offline Grok TTS clip under /voice/{id}.mp3 */
  voiceLineId?: string;
  /** For portrait selection (crew art / gender) */
  gender?: "male" | "female";
  /** Gentleman's club dancer art key + tip stage for portrait */
  dancerKey?: string;
  revealStage?: number;
}

export interface ShopState {
  buildingId: string;
  shopName: string;
  /** Optional bark when the counter opens */
  voiceLineId?: string;
}

/** Crash Pad stash UI (safehouse storage — not looted on wipe) */
export interface StashState {
  cash: number;
  weapons: WeaponId[];
  armors: ArmorId[];
  /** Cash carried on the street (looted on wipe) */
  pocketCash: number;
}

/** Offer listed on the fixer job board */
export interface MissionOffer {
  id: string;
  title: string;
  blurb: string;
  difficulty: 1 | 2 | 3;
  rewardCash: number;
  rewardRep: number;
  bonusCash: number;
  parSeconds: number;
  replay: boolean;
  bestRank?: ContractRank;
  /** Extra payday available by cracking a safe and surviving the second fight. */
  vaultCash?: number;
}

export interface ContractBonusPublic {
  id: "quick" | "clean";
  label: string;
  cash: number;
  eligible: boolean;
  timeLeft?: number;
}

/** Last payday stays readable in the current session after its toast ends. */
export interface MissionDebrief {
  id: string;
  missionId: string;
  title: string;
  rank: ContractRank;
  elapsedSeconds: number;
  baseCash: number;
  bonusCash: number;
  /** Already included in bonusCash. Absent if the crew skipped the safe. */
  vaultCash?: number;
  /** Lights Out is included in bonusCash, independent of the job rank. */
  flashCash?: number;
  totalCash: number;
  rewardRep: number;
  replay: boolean;
  bonuses: ContractBonusPublic[];
}

/** Open job board UI (snapshot-driven, like shop) */
export interface JobBoardState {
  npcId: string;
  npcName: string;
  title: string;
  offers: MissionOffer[];
}

export interface MissionObjectivePublic {
  id: string;
  label: string;
  done: boolean;
}

/** Named goon who died on your watch (Cannon Fodder memorial) */
export interface MemorialEntry {
  id: string;
  name: string;
  gender?: "male" | "female";
  portrait?: CrewPortrait;
  /** Cheerful understatement */
  epitaph: string;
  /** How they went out */
  cause: string;
  /** Server tick when recorded */
  tick: number;
}

/** District row for city map UI */
export interface DistrictPublic {
  id: string;
  name: string;
  short: string;
  blurb: string;
  minRep: number;
  unlocked: boolean;
  danger: "safe" | "risky" | "hot";
  landmark?: string;
  /** Bounds for map sketch */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** First-session guided flow (null when finished or skipped) */
export interface TutorialState {
  step: string;
  title: string;
  body: string;
  /** 1-based index for UI */
  stepIndex: number;
  stepCount: number;
  hintX?: number;
  hintY?: number;
}

export interface MissionVault {
  x: number;
  y: number;
  range: number;
  /** This player's terms, including any repeat-contract adjustment. */
  cash: number;
  stage: "guards" | "choice" | "alarm" | "secured";
  /** Three hearse plate digits in the range 1–3. */
  code: number[];
  /** Number of correct digits so far, shared by the crews still in this room. */
  entered: number;
  near: boolean;
  loud: boolean;
}

/** Active job progress for HUD / debrief */
export interface MissionRuntime {
  id: string;
  title: string;
  /** active = objectives; extract = leave via exit; complete/failed terminal (usually cleared) */
  phase: "active" | "extract" | "complete" | "failed";
  objectives: MissionObjectivePublic[];
  /** Seconds left on timed objectives, if any */
  timeLeft?: number;
  /** Progress 0–1 for hold-style objectives */
  progress?: number;
  /**
   * Party hold co-op: how many crew leaders are currently standing on the point
   * (shared progress — any one advances the meter for everyone on the contract).
   */
  holdersOnPoint?: number;
  /** Party hold co-op: total party members sharing this outdoor hold contract */
  holdersTotal?: number;
  rewardCash: number;
  rewardRep: number;
  /** World hint for the active objective */
  hintX?: number;
  hintY?: number;
  /** Current target for attack orders, resolved on the server. */
  targetUnitId?: string;
  vault?: MissionVault;
  flash?: RaidFlash;
  /** Suggested grenade target and current number of enemies in range. */
  flashAim?: { targetId: string; count: number };
  /** True when running inside a private mission layer (warehouse etc.) */
  instanced?: boolean;
  /** Extraction leads straight back into an outdoor PvP district. */
  exitHot?: boolean;
  bonuses: ContractBonusPublic[];
  elapsedSeconds: number;
  replay: boolean;
}

/** Visual combat event for one tick (muzzle, tracer, hit, etc.) */
export interface CombatFxEvent {
  /** First hit of a fresh ignition. */
  ignite?: boolean;
  /** Only a lethal fire hit. Dead crew can disappear before this snapshot. */
  burnVictim?: { id: string; portrait: CrewPortrait };
  /**
   * shot / melee / flame = attack start;
   * hit / miss / blocked / death = outcome (blocked = wall/cover LoS).
   */
  kind: "shot" | "melee" | "flame" | "hit" | "miss" | "blocked" | "death" | "hydrant_spray";
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  weapon: WeaponId;
  crit?: boolean;
  /** Damage dealt (hit only) — client floating numbers */
  dmg?: number;
}

/** Double Feature at the Rex. Cash is the total take, not a cumulative bonus. */
export const SHOOTOUT_WAVES = [
  { title: "Late Fees", enemies: 1, cash: 100 },
  { title: "The Usher Brothers", enemies: 2, cash: 350 },
  { title: "Final Cut", enemies: 3, cash: 900 },
] as const;

export interface ShootoutState {
  /** One-based index into SHOOTOUT_WAVES. */
  wave: number;
  /** The crew opens fire first, including after each intermission. */
  phase: "ready" | "fight" | "choice";
  remaining: number;
  /** Current wave's take, payable only once cleared. */
  pot: number;
  nextPot: number | null;
}

export interface WorldSnapshot {
  tick: number;
  /**
   * Outdoor day/night phase from server tick (see shared lighting.ts).
   * Client paints sky/overlay/neon; interiors still get district/club tint.
   */
  dayPhase: DayPhase;
  /**
   * Episodic outdoor weather (clear most of the time; rain/storm in short slots).
   * Client draws full-screen rain only when not clear.
   */
  weather: WeatherKind;
  you: {
    characterId: string;
    posseId: string;
    /** Last movement order processed and the server tick just before its first step. */
    moveAck?: { seq: number; tick: number; steering: boolean };
    /** Personal progress on The Dead Line, independent of Rita's contracts. */
    wire: WireStage;
    cash: number;
    rep: number;
    /** Street heat 0–100 (wanted-style pressure) */
    heat: number;
    selectedUnitId: string;
    /** Per-crew loot preference, independent of other posses in the party. */
    autoUpgrade: boolean;
    orders?: CrewOrders;
    insideBuildingId: string | null;
    /** Seconds remaining until respawn; null if alive */
    respawnIn: number | null;
    /** Syndicate-style order banner: IDLE, GOING, ASSASSINATE, etc. */
    clubTrack?: import("./club.js").ClubTrack;
    action: string;
    actionDetail: string | null;
    /** true = safe downtown (PvE), false = war zone (PvP / rival gangs) */
    inSafeZone: boolean;
    /** Current outdoor district id (or interior label) */
    districtId: string;
    districtName: string;
    /** True if current outdoor tile is unlocked for your rep */
    districtUnlocked: boolean;
    /** Cash locked in Crash Pad stash (safe from wipe) */
    stashCash: number;
    /** Hot cars/bikes queued for Grease Tony's chop bay */
    hotWheels?: number;
    /** Outdoor crate marks Pallet Pete will fence */
    crateMarks?: number;
    /** Active bottle buff (label + seconds left) */
    drinkBuff?: { label: string; remainSec: number } | null;
    /** Segregated world id (default `public`) */
    realmId: string;
    /** Display label for HUD (usually same as realmId) */
    realmLabel?: string;
    /** Party id when in a crew with other players */
    partyId?: string | null;
  };
  /** City districts for map UI (rep unlocks) */
  districts: DistrictPublic[];
  units: UnitPublic[];
  posses: PossePublic[];
  buildings: BuildingPublic[];
  props: PropPublic[];
  /** Fleet slots currently off the street, shared by the whole realm. */
  takenCars?: string[];
  mapWidth: number;
  mapHeight: number;
  /** Included when map layer changes (enter/exit building) or first snapshot */
  mapRevision: number;
  blocked?: Array<{ x: number; y: number; type: TileType }>;
  floors?: Array<{ x: number; y: number; type: TileType }>;
  dialogue: DialogueState | null;
  shop: ShopState | null;
  /** Crash Pad stash panel when open */
  stash: StashState | null;
  /** Fixer job board when open */
  jobBoard: JobBoardState | null;
  /** Active mission, if any */
  mission: MissionRuntime | null;
  shootout: ShootoutState | null;
  missionDebrief: MissionDebrief | null;
  /** Latest unpaid exit, cleared on payday. The last paid receipt stays intact. */
  missionSetback?: { missionId: MissionId; tick: number; outcome: "failed" | "abandoned" };
  /** First-session tutorial coach (null if done/skipped) */
  tutorial: TutorialState | null;
  /** Fallen named goons (your posse only) */
  memorials: MemorialEntry[];
  /** Server wants memorial wall open (priest / message) */
  memorialOpen: boolean;
  /** Party roster when grouped with other players (same realm) */
  party: PartyState | null;
  /** Pending invite for you (accept/decline) */
  partyInvite: PartyInvitePublic | null;
  /** Online player presence in this realm */
  presence: PresenceEntry[];
  recentChat: ChatLine[];
  combatLog: string[];
  /** Combat VFX that occurred since last snapshot (this tick) */
  fx?: CombatFxEvent[];
}

/** Ordered WebSocket changes against the last frame actually sent to this viewer.
 * Replacements include spawn, changed loadout/health, and reordered slots.
 * Positions are absolute millitiles so rounding never accumulates. */
export interface SnapshotDelta {
  base: number;
  tick: number;
  state?: Partial<WorldSnapshot>;
  clear?: (keyof WorldSnapshot)[];
  count?: number;
  units?: ([index: number, unit: UnitPublic] | [index: number, x: number, y: number, facing: number])[];
  fx?: CombatFxEvent[];
}

/** Pure and self-contained so browser probes can use the same decoder. */
export function applySnapshotDelta(previous: WorldSnapshot, delta: SnapshotDelta): WorldSnapshot {
  if (previous.tick !== delta.base) throw new Error("Missing snapshot baseline");
  const next = { ...previous, ...delta.state, tick: delta.tick };
  // These fields are one-shot deliveries, never inherited from a previous frame.
  delete next.floors;
  delete next.blocked;
  delete next.fx;
  if (delta.fx) next.fx = delta.fx;
  if (delta.clear) for (const field of delta.clear) delete next[field];
  // The one private value in the public roster already travels in "you".
  if (!delta.state?.posses && previous.you.cash !== next.you.cash) {
    next.posses = previous.posses.map(p => p.id === next.you.posseId ? { ...p, cash: next.you.cash } : p);
  }
  if (delta.units || delta.count != null) {
    next.units = previous.units.slice(0, delta.count);
    for (const change of delta.units ?? []) {
      const i = change[0];
      next.units[i] = change.length === 2 ? change[1] : {
        ...previous.units[i], x: change[1] / 1000, y: change[2] / 1000, facing: change[3],
      };
    }
  }
  return next;
}

/** Client -> Server */
export type ClientMessage =
  | { type: "auth"; name: string; protocolVersion: number; realm?: string; deltas?: boolean }
  | { type: "intent.move"; x: number; y: number; unitIds?: string[]; seq?: number }
  /** Continuous free movement in world space (normalized or zero to stop). */
  | { type: "intent.dir"; dx: number; dy: number; seq?: number }
  | { type: "intent.stop" }
  | { type: "intent.fire"; targetId?: string; x?: number; y?: number }
  | { type: "intent.select"; unitId: string }
  | { type: "posse.trade"; unitId: string; trade: Trade }
  | { type: "posse.hire"; trade: Trade }
  | { type: "posse.sign"; recruit: NamedPortrait }
  | { type: "posse.order"; trade: Trade }
  | { type: "jobBoard.call" }
  /** Optional targetUnitId: talk to that NPC when in range (click-to-talk). */
  | { type: "intent.interact"; targetUnitId?: string; propId?: string }
  | { type: "intent.park" }
  | { type: "intent.exit" }
  /** Rename boss / display name (2–20 chars, unique on this realm). */
  | { type: "settings.look"; look: BossLook }
  | { type: "settings.rename"; name: string }
  | { type: "dialogue.choice"; choiceId: string }
  | { type: "dialogue.close" }
  | { type: "shop.buyWeapon"; weaponId: WeaponId; unitId: string }
  | { type: "shop.buyArmor"; armorId: ArmorId; unitId: string }
  | { type: "shop.buyUpgrade"; upgradeId: UpgradeId; unitId: string }
  /** Top up limited weapon ammo to max for selected crew member */
  | { type: "shop.buyAmmo"; weaponId: WeaponId; unitId: string }
  | { type: "shop.close" }
  /** Crash Pad stash (safehouse only) */
  | { type: "stash.close" }
  | { type: "stash.depositCash"; amount: number }
  | { type: "stash.withdrawCash"; amount: number }
  | { type: "stash.depositWeapon"; weaponId: WeaponId; unitId: string }
  | { type: "stash.withdrawWeapon"; weaponId: WeaponId; unitId: string }
  | { type: "stash.depositArmor"; armorId: ArmorId; unitId: string }
  | { type: "stash.withdrawArmor"; armorId: ArmorId; unitId: string }
  | { type: "stash.depositAll"; unitId: string }
  | { type: "jobBoard.accept"; missionId: string }
  | { type: "jobBoard.close" }
  | { type: "mission.abandon" }
  /** Echo the current entered count so simultaneous co-op taps count once. */
  | { type: "mission.flash"; targetId: string }
  | { type: "mission.vault"; digit: number; index: number }
  | { type: "shootout"; action: "start" | "bank" | "push" | "quit" }
  | { type: "tutorial.skip" }
  /** Optional client-only request — server may ignore; reserved for map waypoint */
  | { type: "map.ping"; x: number; y: number; seq?: number }
  | { type: "memorial.open" }
  | { type: "memorial.close" }
  | { type: "posse.setWeapon"; unitId: string; weaponId: WeaponId }
  | { type: "posse.setArmor"; unitId: string; armorId: ArmorId }
  | { type: "posse.autoUpgrade"; enabled: boolean }
  /** Invite another player by display name (same realm) */
  | { type: "party.invite"; targetName: string }
  | { type: "party.accept" }
  | { type: "party.decline" }
  | { type: "party.leave" }
  /** Leader kicks a member by posse id */
  | { type: "party.kick"; posseId: string }
  /** Proximity by default; party channel only if you are in a party */
  | { type: "chat"; text: string; channel?: "proximity" | "party" }
  | { type: "ping"; t: number };

/** Fancy loot / combat notifications (UI toasts) */
export interface NotifyLootUpgrade {
  kind: "weapon" | "armor";
  id: string;
  name: string;
  /** Strictly better than at least one recipient's best usable gear before the wipe. */
  upgrade: boolean;
}

export type ServerMessage =
  | { type: "auth.ok"; characterId: string; posseId: string; token: string; realmId: string }
  | { type: "auth.fail"; reason: string }
  | { type: "snapshot"; data: WorldSnapshot }
  | { type: "snapshot.delta"; data: SnapshotDelta }
  | { type: "event"; text: string }
  | { type: "chat"; line: ChatLine }
  | { type: "reject"; reason: string }
  | { type: "pong"; t: number }
  /** Dramatic UI notifications (loot upgrades, death, downed) */
  | {
      type: "notify";
      kind: "loot";
      title: string;
      subtitle?: string;
      cash: number;
      victimName: string;
      upgrades: NotifyLootUpgrade[];
      otherItems: string[];
      /** People whose gear changed this wipe. Omitted for manual loadouts. */
      autoEquipped?: number;
    }
  | { type: "notify"; kind: "killed"; title: string; body: string }
  | { type: "notify"; kind: "downed"; title: string; body: string }
  | {
      type: "notify";
      kind: "mission";
      title: string;
      body: string;
      cash?: number;
      rep?: number;
      /** complete = payday; failed = wipe/abandon; omit for generic contract pings */
      outcome?: "complete" | "failed" | "brief";
    }
  /** Play a prebaked NPC voice line (/voice/{lineId}.mp3) */
  | { type: "voice.play"; lineId: string };
