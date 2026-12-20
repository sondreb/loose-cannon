/** The Dead Line. A single cassette can change hands only once. */
export type WireStage = "ringing" | "motel" | "drop" | "mail" | "pier";
export type WirePropId = "wire_start" | "wire_motel" | "wire_mail" | "wire_pier";

export interface WireStop {
  id: WirePropId;
  label: string;
  payoff: string;
}

export const WIRE_REWARDS = {
  mail: { cash: 350, rep: 4, heat: 0 },
  pier: { cash: 900, rep: 1, heat: 18 },
} as const;

const stops: Record<WireStage, readonly WireStop[]> = {
  ringing: [{ id: "wire_start", label: "Answer the phone", payoff: "Downtown · The Dead Line" }],
  motel: [{ id: "wire_motel", label: "Motel phone", payoff: "Sunset Mile · Find the tape" }],
  drop: [
    { id: "wire_mail", label: "Mail the tape", payoff: `Safe · $${WIRE_REWARDS.mail.cash} · +${WIRE_REWARDS.mail.rep} rep` },
    { id: "wire_pier", label: "Sell the tape", payoff: `War zone · $${WIRE_REWARDS.pier.cash} · +${WIRE_REWARDS.pier.heat} heat` },
  ],
  mail: [],
  pier: [],
};

/** Join these IDs with outdoor snapshot props for authoritative coordinates. */
export function wireStops(stage: WireStage = "ringing"): readonly WireStop[] {
  return stops[stage];
}
