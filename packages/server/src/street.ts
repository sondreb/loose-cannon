import type { Gender } from "./names.js";

/** Each named street hire has a first impression, a lead worth $25 and a callback. */
interface StreetContact {
  gender: Gender;
  intro: string;
  tip: string;
  joined: string;
}

export const STREET_CONTACTS: Record<string, StreetContact | undefined> = {
  npc_street: {
    gender: "male",
    intro: "I sold this corner to three different gangs. If a fourth asks, you’re my real estate agent.",
    tip: "Protection Corner’s south of the tracks. Take the job from Rita first. Otherwise you’re just standing there with your dick out.",
    joined: "You get the corner, too. I’m feeling generous.",
  },
  npc_street2: {
    gender: "female",
    intro: "My ex took the car, the dog and half the money. The dog’s the only one who still recognizes me in a ski mask.",
    tip: "The Dumpster Dogs run the west side past the tracks. Pipes and shotguns. Keep your distance and let the bastards come to you.",
    joined: "I call shotgun. The dog’s riding up front.",
  },
  npc_street3: {
    gender: "female",
    intro: "I ticketed a hearse during a funeral. Driver said he’d only be a minute. I told him the passenger had all fucking day.",
    tip: "Steal a ride, park it, take the hot title to Grease Tony at the garage. He pays better than the city. So does a parking meter.",
    joined: "First time I’ve ever been paid to leave a car running.",
  },
  npc_street4: {
    gender: "male",
    intro: "Hundred bucks. No speeches.",
    tip: "Crash Pad. Stash your cash before you cross the tracks. Dead men get robbed.",
    joined: "That was the speech.",
  },
  npc_street5: {
    gender: "male",
    intro: "I proposed on this bench. She said she’d sleep on it. Turns out I’m the one sleeping on it.",
    tip: "Last Resort on Sunset Mile. Forty-five bucks gets your walking wounded a bed. For that money I’d want breakfast and a cigarette.",
    joined: "If she comes back, tell her I found a place with a roof.",
  },
  npc_street6: {
    gender: "female",
    intro: "The cops asked what I saw from this stoop. I said, ‘How much of it can you afford?’",
    tip: "Try the payphone marked The Dead Line, just east of here. June Cash gets calls from her dead husband. Mine can’t even manage a birthday card.",
    joined: "Keep the change. I’ll tell the cops we never met.",
  },
  npc_street7: {
    gender: "female",
    intro: "I did lights at the Twister. One night I hit the house lights by mistake. Six divorces. Two engagements.",
    tip: "Buy Val Stitch a drink at the Titty Twister. She’ll talk medic work. She patched up both grooms.",
    joined: "I’ll work nights. Daylight makes me look honest.",
  },
  npc_street8: {
    gender: "male",
    intro: "I found a severed hand in a crate with a wedding ring on it. That’s how I got engaged.",
    tip: "Street crates leave marks. Fence ’em with Pallet Pete at the warehouse. If he offers to shake on it, check the hand.",
    joined: "I’d show you a picture of the fiancée, but you’ve seen the best part.",
  },
  npc_street9: {
    gender: "male",
    intro: "I changed the sheets at the Last Resort for eleven years. I know which councilmen wear stockings. I know their sizes.",
    tip: "Ask at the motel counter about the City Hall file. Five leads, $450 from the Gazette. I got a fucking byline.",
    joined: "Discretion’s included. Laundry’s extra.",
  },
  npc_street10: {
    gender: "female",
    intro: "I’m the reason the Lucky 7 bolts the stools down. You ever try to get a jackpot out of a machine with a little purse?",
    tip: "At the Lucky 7, a pair gets your ten back. Three sevens pay $150. The manager’s teeth cost eight hundred. Do the math.",
    joined: "We’re square as soon as I find the other seven hundred.",
  },
  npc_street11: {
    gender: "male",
    intro: "Penny and I got married at the casino. She bet the marriage wouldn’t last a week. I gave her eight days out of spite.",
    tip: "Royal Palms can send cash straight to your Crash Pad. A hundred at a time. I should’ve done that before the honeymoon.",
    joined: "If Penny’s coming, she gets the house. I get the getaway car.",
  },
};
