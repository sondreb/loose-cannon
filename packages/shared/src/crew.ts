import { TICK_HZ } from "./constants.js";
import type { NamedPortrait } from "./recruits.js";

/** One shared charge in a private raid, including any extra waves. */
export const FLASH = {
  fuse: Math.round(.55 * TICK_HZ), duration: Math.round(2.4 * TICK_HZ), radius: 2.65, bonus: 100,
} as const;

export interface RaidFlash {
  fromX: number;
  fromY: number;
  x: number;
  y: number;
  burstAt: number;
  /** Undefined in flight, empty if everyone escaped. */
  stunned?: string[];
  earned?: boolean;
}

/** A crew can cover all three trades. Extra hands share a cooldown. */
export const TRADES = {
  gunner: {
    name: "Gunner", key: "Q", order: "Blitz", duration: 2.6, cooldown: 12,
    trait: "+5% hit chance",
    effect: "The whole crew fires 50% faster with +15% accuracy.",
  },
  heavy: {
    name: "Heavy", key: "F", order: "Brace", duration: 3, cooldown: 14,
    trait: "10% less damage taken",
    effect: "Halve incoming damage for your whole crew.",
  },
  medic: {
    name: "Medic", key: "R", order: "Patch", duration: 0, cooldown: 22,
    trait: "10% faster shots",
    effect: "Restore 35 HP to the worst hurt. A downed boss gets up first.",
  },
} as const;

export type Trade = keyof typeof TRADES;
/** Vince charges extra to send a specialist out to the street. */
export const CALL_HIRE_COST = 200;
export const TRADE_IDS = Object.keys(TRADES) as Trade[];

export function activeTicks(readyAt: CrewOrders["readyAt"] | undefined, trade: Trade, now: number) {
  const def = TRADES[trade];
  return Math.max(0, (readyAt?.[trade] ?? 0) - now - Math.round((def.cooldown - def.duration) * TICK_HZ));
}

export function crewRank(wins: number) {
  if (wins >= 8) return { title: "Ace", next: null, power: 10 };
  if (wins >= 3) return { title: "Made", next: 8, power: 5 };
  return { title: "Rookie", next: 3, power: 0 };
}

export interface CrewOrders {
  canAssign: boolean;
  hire?: Trade;
  canHire: boolean;
  signed?: NamedPortrait[];
  /** Ready also includes the opening shot of a private fight. */
  engaged: boolean;
  canPatch: boolean;
  targetId: string | null;
  /** Absolute simulation ticks. A role swap cannot refresh an order. */
  readyAt: Partial<Record<Trade, number>>;
  lockUntil: number;
  last?: { trade: Trade; tick: number; caller: string; patient?: string; patientId?: string; healed?: number };
}
