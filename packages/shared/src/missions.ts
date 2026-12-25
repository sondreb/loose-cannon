/**
 * Starter job catalog (Mode A).
 * Outdoor jobs run on the hub map; instanced jobs use a private layer
 * (warehouse / garage / coldstore / church / gym). Street / rival / temple packs
 * + last_hymn wire orphan props and ambient gangs (incl. outdoor Choir) to Rita's board.
 * Server is authoritative for progress and rewards.
 */

export type MissionId =
  | "protection_corner"
  | "smash_stash"
  | "collect_debt"
  | "neon_crossfire"
  | "warehouse_raid"
  | "widows_cut"
  | "still_not_guns"
  | "parking_tax"
  | "chop_shop_raid"
  | "rail_rats"
  | "cold_storage"
  | "pier_punch"
  | "chapel_cleanse"
  | "toll_booth"
  | "keep_frozen"
  | "viper_nest"
  | "lot_ride"
  | "silk_hit"
  | "chrome_out"
  | "temple_sweat"
  | "west_wreck"
  | "last_hymn";

export type MissionObjectiveKind =
  | "hold"
  | "interact_prop"
  | "kill_unit"
  | "clear_hostiles"
  | "extract";

export interface MissionObjectiveDef {
  id: string;
  label: string;
  kind: MissionObjectiveKind;
  /** Prop id for hold / interact */
  propId?: string;
  /** AI posse id whose boss must die (kill_unit) */
  targetPosseId?: string;
  /** Seconds to hold near prop (hold) */
  holdSeconds?: number;
  /** Interact range override (tiles) */
  range?: number;
}

export interface MissionInstanceDef {
  /** Reuse this building's interior footprint for the private layer */
  templateBuildingId: string;
  /** How many hostile goons to spawn (plus one boss) */
  enemyCount: number;
  /** Threat tier for spawned hostiles (1–4) */
  enemyThreat: number;
  /** Flavor prefix for hostile names (e.g. "Bay", "Chop") */
  enemyLabel?: string;
}

export interface MissionDef {
  id: MissionId;
  title: string;
  /** Cannon Fodder–style cheerful understatement */
  blurb: string;
  /** A short payoff for the completion toast. Kept off the job board. */
  ending: string;
  difficulty: 1 | 2 | 3;
  rewardCash: number;
  rewardRep: number;
  objectives: MissionObjectiveDef[];
  /** Optional pointer for HUD / smoke (outdoor jobs) */
  hintX?: number;
  hintY?: number;
  /** When set, accept teleports into a private instance layer */
  instance?: MissionInstanceDef;
  /** Optional side score. Opening the safe seals the doors for a second fight. */
  vault?: { x: number; y: number; range: number; cash: number };
}

export type ContractRank = "S" | "A" | "B";

/** A replay keeps the combat loop funded without farming street reputation. */
export function contractTerms(def: MissionDef, replay = false) {
  const rewardCash = replay ? Math.round(def.rewardCash * 0.6) : def.rewardCash;
  return {
    rewardCash,
    ...(def.vault ? { vaultCash: replay ? Math.round(def.vault.cash * 0.6) : def.vault.cash } : {}),
    rewardRep: replay ? 0 : def.rewardRep,
    bonusCash: Math.round(rewardCash * 0.2),
    parSeconds: def.instance ? 180 : def.objectives.some((o) => o.kind === "kill_unit") ? 240 : 150,
  };
}

export const MISSIONS: Record<MissionId, MissionDef> = {
  smash_stash: {
    id: "smash_stash",
    title: "Smash & Grab",
    blurb:
      "Crack the downtown crate marked ‘Definitely not guns.’ Customs waved it through as a marital aid. My husband signed for it.",
    ending: "The warranty covers premature discharge.",
    difficulty: 1,
    rewardCash: 280,
    rewardRep: 2,
    objectives: [
      {
        id: "crack_crate",
        label: "Smash the stash crate",
        kind: "interact_prop",
        propId: "cr1",
        range: 2.4,
      },
    ],
    hintX: 44,
    hintY: 28,
  },
  widows_cut: {
    id: "widows_cut",
    title: "The Widows' Cut",
    blurb:
      "The Doyle boys strip hearses. Then they bill the widows. Drop them for Rita and walk, or punch the hearse plate into their safe. Opening it calls security. A wrong digit brings an extra bastard.",
    ending: "The widows got their garage back. Rita gets to break the news about the safe.",
    difficulty: 2,
    rewardCash: 400,
    rewardRep: 4,
    instance: {
      templateBuildingId: "garage",
      enemyCount: 1,
      enemyThreat: 1,
      enemyLabel: "Doyle",
    },
    vault: { x: 54.5, y: 86.5, range: 1.8, cash: 700 },
    objectives: [
      { id: "brothers", label: "Drop the Doyle boys", kind: "clear_hostiles" },
      { id: "extract", label: "Extract at the exit door", kind: "extract" },
    ],
  },
  neon_crossfire: {
    id: "neon_crossfire",
    title: "Neon Crossfire",
    blurb: "Midnight at the pawn shop. Three loan sharks have Rita’s cab pinned down. Clear the intersection and get out before the meter costs more than the job.",
    ending: "The cabbie’s alive. He’s added a cleaning fee and a second mortgage.",
    difficulty: 2,
    rewardCash: 500,
    rewardRep: 5,
    instance: {
      templateBuildingId: "shop_pawn",
      enemyCount: 2,
      enemyThreat: 2,
      enemyLabel: "Shark",
    },
    objectives: [
      { id: "crossroads", label: "Take out the loan sharks", kind: "clear_hostiles" },
      { id: "extract", label: "Get off the corner", kind: "extract" },
    ],
  },
  warehouse_raid: {
    id: "warehouse_raid",
    title: "Warehouse Wipe",
    blurb:
      "Private job. Some bastards stole a truckload of condoms. Now they’re selling protection in my loading bay. Clear it and get out.",
    ending: "Pete’s doing inventory. He says we’re one short.",
    difficulty: 2,
    rewardCash: 450,
    rewardRep: 4,
    instance: {
      templateBuildingId: "warehouse",
      enemyCount: 2,
      enemyThreat: 1,
    },
    objectives: [
      {
        id: "clear_bay",
        label: "Neutralize hostiles in the bay",
        kind: "clear_hostiles",
      },
      {
        id: "extract",
        label: "Extract at the exit door",
        kind: "extract",
      },
    ],
  },
  protection_corner: {
    id: "protection_corner",
    title: "Corner Tax",
    blurb:
      "Hold Protection Corner for 12 seconds. That’s how long it takes my ex to get his trousers on and run out the back.",
    ending: "New record. Eleven seconds flat, including the belt.",
    difficulty: 1,
    rewardCash: 350,
    rewardRep: 3,
    objectives: [
      {
        id: "hold_corner",
        label: "Hold Protection Corner (~12s)",
        kind: "hold",
        propId: "p1",
        holdSeconds: 12,
        range: 2.5,
      },
    ],
    hintX: 30,
    hintY: 48,
  },
  collect_debt: {
    id: "collect_debt",
    title: "Debt Collection",
    blurb:
      "The Dumpster Dogs boss put up a kidney as collateral. Turns out it’s mine. Drop him west of the tracks.",
    ending: "The bank sent a fruit basket. My blood type was on the card.",
    difficulty: 2,
    rewardCash: 500,
    rewardRep: 5,
    objectives: [
      {
        id: "drop_boss",
        label: "Drop the Dumpster Dogs boss",
        kind: "kill_unit",
        targetPosseId: "ai_dogs",
      },
    ],
    hintX: 14,
    hintY: 54,
  },
  still_not_guns: {
    id: "still_not_guns",
    title: "Still Not Guns",
    blurb:
      "Crack the War Fringe crate marked ‘Still not guns.’ Same supplier. This time my husband’s offered to assemble it himself.",
    ending: "He’s got three screws left over and a hell of a limp.",
    difficulty: 1,
    rewardCash: 300,
    rewardRep: 2,
    objectives: [
      {
        id: "crack_crate2",
        label: "Smash the war-fringe crate",
        kind: "interact_prop",
        propId: "cr2",
        range: 2.4,
      },
    ],
    hintX: 58,
    hintY: 50,
  },
  parking_tax: {
    id: "parking_tax",
    title: "Parking Racket",
    blurb:
      "Hold the south lot for 15 seconds. Every car in there’s stolen. We’re charging the owners for parking until they find out.",
    ending: "We got a complaint. Some prick wants his validation stamped.",
    difficulty: 2,
    rewardCash: 400,
    rewardRep: 3,
    objectives: [
      {
        id: "hold_lot",
        label: "Hold Parking Racket (~15s)",
        kind: "hold",
        propId: "p3",
        holdSeconds: 15,
        range: 2.5,
      },
    ],
    hintX: 50,
    hintY: 66,
  },
  chop_shop_raid: {
    id: "chop_shop_raid",
    title: "Chop Shop Sweep",
    blurb:
      "Private job. Tony’s boys sold him his own car in sixteen installments. Clear the chop shop and take the exit before he counts the parts.",
    ending: "Tony’s found the ashtray. He’s still in it for the other fifteen.",
    difficulty: 2,
    rewardCash: 520,
    rewardRep: 5,
    instance: {
      templateBuildingId: "garage",
      enemyCount: 2,
      enemyThreat: 2,
      enemyLabel: "Chop",
    },
    objectives: [
      {
        id: "clear_floor",
        label: "Neutralize hostiles in the shop",
        kind: "clear_hostiles",
      },
      {
        id: "extract",
        label: "Extract at the exit door",
        kind: "extract",
      },
    ],
  },
  rail_rats: {
    id: "rail_rats",
    title: "Rail Rat Removal",
    blurb:
      "The Rail Rats boss collects a fee on every suitcase off the fringe tracks. Drop him before my mother gets off the train.",
    ending: "Ma got in early. You owe her an umbrella and an explanation.",
    difficulty: 2,
    rewardCash: 420,
    rewardRep: 4,
    objectives: [
      {
        id: "drop_rats",
        label: "Drop the Rail Rats boss",
        kind: "kill_unit",
        targetPosseId: "ai_rats",
      },
    ],
    hintX: 42,
    hintY: 48,
  },
  cold_storage: {
    id: "cold_storage",
    title: "Ice Box Eviction",
    blurb:
      "Private job. A crew moved into Ida’s pier freezer to beat the heat. Clear the icebox and get out before the door sticks.",
    ending: "Ida put a little sign up. ‘No vacancies until spring.’",
    difficulty: 3,
    rewardCash: 580,
    rewardRep: 6,
    instance: {
      templateBuildingId: "coldstore",
      enemyCount: 2,
      // Threat 1 keeps freezer readable after chop (threat-2 uzis + forced leather melted full kevlar trios)
      enemyThreat: 1,
      enemyLabel: "Frost",
    },
    objectives: [
      {
        id: "clear_freezer",
        label: "Neutralize hostiles in the freezer",
        kind: "clear_hostiles",
      },
      {
        id: "extract",
        label: "Extract at the exit door",
        kind: "extract",
      },
    ],
  },
  pier_punch: {
    id: "pier_punch",
    title: "Pier Punch",
    blurb:
      "The Wharf Boss charges dockers for bathroom breaks. Drop the Pier Punchers’ boss down by the water. For God’s sake, hurry.",
    ending: "First time I’ve seen forty men give a standing ovation facing a wall.",
    difficulty: 2,
    rewardCash: 480,
    rewardRep: 4,
    objectives: [
      {
        id: "drop_docks",
        label: "Drop the Pier Punchers boss",
        kind: "kill_unit",
        targetPosseId: "ai_docks",
      },
    ],
    hintX: 84,
    hintY: 52,
  },
  chapel_cleanse: {
    id: "chapel_cleanse",
    title: "Chapel Cleanse",
    blurb:
      "Private job. The choir put a microphone in Father Trouble’s confessional. Clear the chapel, then get out. Leave the tapes to me.",
    ending: "Track seven’s the mayor. Track eight’s his wife with a better alibi.",
    difficulty: 2,
    rewardCash: 540,
    rewardRep: 5,
    instance: {
      templateBuildingId: "church",
      enemyCount: 2,
      enemyThreat: 2,
      enemyLabel: "Choir",
    },
    objectives: [
      {
        id: "clear_nave",
        label: "Neutralize hostiles in the chapel",
        kind: "clear_hostiles",
      },
      {
        id: "extract",
        label: "Extract at the exit door",
        kind: "extract",
      },
    ],
  },
  toll_booth: {
    id: "toll_booth",
    title: "Unofficial Toll",
    blurb:
      "Hold the unofficial toll booth on the war strip for 15 seconds. City Hall wants to see if a painted line can turn a profit.",
    ending: "They’ve approved a second lane. It goes through a house.",
    difficulty: 2,
    rewardCash: 430,
    rewardRep: 4,
    objectives: [
      {
        id: "hold_toll",
        label: "Hold Unofficial Toll (~15s)",
        kind: "hold",
        propId: "p2",
        holdSeconds: 15,
        range: 2.5,
      },
    ],
    hintX: 72,
    hintY: 48,
  },
  keep_frozen: {
    id: "keep_frozen",
    title: "Keep Frozen",
    blurb:
      "Smash the crate marked ‘Keep frozen’ on the docks. Ida swears it’s a side of beef. Beef doesn’t usually have a pager.",
    ending: "The pager went off. Somebody’s going to miss a very important lunch.",
    difficulty: 1,
    rewardCash: 320,
    rewardRep: 2,
    objectives: [
      {
        id: "crack_crate3",
        label: "Smash the docks freeze crate",
        kind: "interact_prop",
        propId: "cr3",
        range: 2.4,
      },
    ],
    hintX: 84,
    hintY: 56,
  },
  viper_nest: {
    id: "viper_nest",
    title: "Viper Nest",
    blurb:
      "Queen Fang’s collecting a cut of the dancers’ tips south of the Twister. Drop the Neon Vipers boss. The girls passed a hat.",
    ending: "Cherry says keep the hat. Wash it first.",
    difficulty: 3,
    rewardCash: 650,
    rewardRep: 7,
    objectives: [
      {
        id: "drop_vipers",
        label: "Drop the Neon Vipers boss",
        kind: "kill_unit",
        targetPosseId: "ai_neon",
      },
    ],
    hintX: 92,
    hintY: 62,
  },
  lot_ride: {
    id: "lot_ride",
    title: "Lot Ride",
    blurb:
      "The Lot Lizards’ Road Captain brought twelve bikes to a quiet divorce hearing. Drop the bastard in the far south lot.",
    ending: "His ex got custody of the bikes. She’s teaching the judge to ride.",
    difficulty: 2,
    rewardCash: 540,
    rewardRep: 5,
    objectives: [
      {
        id: "drop_lot",
        label: "Drop the Lot Lizards Road Captain",
        kind: "kill_unit",
        targetPosseId: "ai_lot",
      },
    ],
    hintX: 52,
    hintY: 76,
  },
  silk_hit: {
    id: "silk_hit",
    title: "Silk Hit",
    blurb:
      "Drop the Southside Slicks’ Silk Capo east of the tracks. He’s got my tailor sewing names into burial suits. Mine was a size too big.",
    ending: "The tailor sends his apologies. He’d allowed for a vest.",
    difficulty: 3,
    rewardCash: 560,
    rewardRep: 6,
    objectives: [
      {
        id: "drop_slicks",
        label: "Drop the Southside Slicks boss",
        kind: "kill_unit",
        targetPosseId: "ai_south",
      },
    ],
    hintX: 78,
    hintY: 55,
  },
  chrome_out: {
    id: "chrome_out",
    title: "Chrome Out",
    blurb:
      "Iron Hands broke a girl’s jaw over a bar tab. She’s wired shut for six weeks. Drop the Chrome Fists boss on the fringe.",
    ending: "She wrote ‘thank you’ on a napkin. Other side’s his fucking tab.",
    difficulty: 2,
    rewardCash: 530,
    rewardRep: 5,
    objectives: [
      {
        id: "drop_chrome",
        label: "Drop the Chrome Fists boss",
        kind: "kill_unit",
        targetPosseId: "ai_chrome",
      },
    ],
    hintX: 65,
    hintY: 48,
  },
  temple_sweat: {
    id: "temple_sweat",
    title: "Temple Sweat",
    blurb:
      "Private job. Coach Brick tried cancelling his gym membership. They changed the locks on his own damn gym. Clear the mats and get out.",
    ending: "They still need thirty days’ notice in writing.",
    difficulty: 2,
    rewardCash: 560,
    rewardRep: 5,
    instance: {
      templateBuildingId: "gym",
      enemyCount: 2,
      enemyThreat: 2,
      enemyLabel: "Iron",
    },
    objectives: [
      {
        id: "clear_mats",
        label: "Neutralize hostiles in the gym",
        kind: "clear_hostiles",
      },
      {
        id: "extract",
        label: "Extract at the exit door",
        kind: "extract",
      },
    ],
  },
  west_wreck: {
    id: "west_wreck",
    title: "West End Wreck",
    blurb:
      "Drop the West End Wreckers’ Foreman near the west fringe. He knocked down my favorite bar with my husband still in it.",
    ending: "I loved that bar.",
    difficulty: 2,
    rewardCash: 510,
    rewardRep: 5,
    objectives: [
      {
        id: "drop_west",
        label: "Drop the West End Wreckers Foreman",
        kind: "kill_unit",
        targetPosseId: "ai_west",
      },
    ],
    hintX: 18,
    hintY: 50,
  },
  last_hymn: {
    id: "last_hymn",
    title: "Last Hymn",
    blurb:
      "Drop the Choir of Pain’s Choirmaster south of Our Lady. He plays at every funeral in town. Business was slow, so he started drumming up work.",
    ending: "The organist offered to fill in. Father Trouble took his keys.",
    difficulty: 2,
    rewardCash: 500,
    rewardRep: 5,
    objectives: [
      {
        id: "drop_choir",
        label: "Drop the Choir of Pain Choirmaster",
        kind: "kill_unit",
        targetPosseId: "ai_church",
      },
    ],
    hintX: 28,
    hintY: 58,
  },
};

export const MISSION_ORDER: MissionId[] = [
  "smash_stash",
  "neon_crossfire",
  "widows_cut",
  "warehouse_raid",
  "protection_corner",
  "collect_debt",
  "still_not_guns",
  "parking_tax",
  "chop_shop_raid",
  "rail_rats",
  "cold_storage",
  "pier_punch",
  "chapel_cleanse",
  "toll_booth",
  "keep_frozen",
  "viper_nest",
  "lot_ride",
  "silk_hit",
  "chrome_out",
  "temple_sweat",
  "west_wreck",
  "last_hymn",
];

export function listMissionOffers(opts?: {
  /** Mission ids already completed this session (Mode A in-memory) */
  completedIds?: Iterable<string>;
  bestRanks?: Partial<Record<MissionId, ContractRank>>;
}): Array<{
  id: MissionId;
  title: string;
  blurb: string;
  difficulty: 1 | 2 | 3;
  rewardCash: number;
  rewardRep: number;
  bonusCash: number;
  parSeconds: number;
  replay: boolean;
  bestRank?: ContractRank;
  vaultCash?: number;
}> {
  const done = new Set(opts?.completedIds ?? []);
  return MISSION_ORDER.filter((id) => !done.has(id) || !!MISSIONS[id].instance).map((id) => {
    const m = MISSIONS[id];
    const replay = done.has(id);
    return {
      id: m.id,
      title: m.title,
      blurb: m.blurb,
      difficulty: m.difficulty,
      ...contractTerms(m, replay),
      replay,
      bestRank: opts?.bestRanks?.[id],
    };
  });
}
