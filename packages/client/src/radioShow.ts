import { MISSIONS, type MissionId, type UnitPublic, type WorldSnapshot } from "@loose-cannon/shared";

// Both witnesses are lying. Never substitute these lines for Rita's receipt.
const stories: Record<MissionId, [witness: string, first: string, second: string]> = {
  smash_stash: ["Pallet Pete", "That crate was full of guns. I packed ’em myself.", "It was a dozen left boots. Pete shipped the guns to a bowling alley."],
  still_not_guns: ["Freight inspector", "Same bloody guns as last time. We put a tracker in the stock.", "You tracked a rocking horse all the way to the war zone."],
  protection_corner: ["Mrs. Pino", "Everyone on the corner paid up. Even the blind accordion player.", "Nobody paid a dime. They stood there holding his hat for him."],
  collect_debt: ["Dogs’ treasurer", "The boss settled up in cash. Both kidneys accounted for.", "Then why’s my cousin walking around with a kidney that barks?"],
  warehouse_raid: ["Bay foreman", "They came through the skylight on ropes. Very professional.", "There’s no skylight. They rode in on a forklift yelling ‘beep, beep.’"],
  widows_cut: ["Ma Doyle", "My boys drove that hearse out under their own steam.", "They did leave in the hearse. Neither one was driving."],
  neon_crossfire: ["Cab dispatch", "Rita jumped out before the shooting. Left the meter running.", "Rita never left the cab. She leaned out to shoot the meter."],
  parking_tax: ["Lot attendant", "They took every last quarter out of those meters.", "They left the quarters. Took the whole goddamn lot sign."],
  chop_shop_raid: ["Grease Tony", "One car missing. Red coupe. Four wheels.", "Four coupes missing, Tony. They left you one wheel."],
  rail_rats: ["Night porter", "Rat boss got away on the midnight express.", "Last train was at ten. What you saw was a shopping cart on fire."],
  cold_storage: ["Pier watch", "Freezer’s empty. I checked every hook.", "Check again. Half the night shift’s hanging up there in their coats."],
  pier_punch: ["Dock steward", "Wharf Boss went straight to the bottom. Concrete shoes.", "Saw him swimming for Jersey. Cheap fucking concrete."],
  chapel_cleanse: ["Altar guild", "Nobody touched the collection plate. There’s still a dollar in it.", "That’s a tip. They took the whole damn altar."],
  toll_booth: ["Highway patrol", "Real booth. Fake badges. I confiscated three.", "Painted booth. Real badges. You were working the other lane."],
  keep_frozen: ["Fishmonger", "Atlantic cod. Still twitching when the lid came off.", "Cod don’t wear pinkie rings, sweetheart."],
  viper_nest: ["Snake Charmer", "Queen Fang slipped out the back dressed as a cop.", "That was a cop dressed as Queen Fang. Hell of a pair of legs."],
  lot_ride: ["Road captain’s ex", "He died on his bike, the way he wanted.", "He went down unlocking a borrowed ten-speed."],
  silk_hit: ["The tailor", "Silk Capo’s jacket stopped every round. Imported cloth.", "I held it to the light. Looked like the skyline at Christmas."],
  chrome_out: ["Scrap dealer", "Iron Hands walked away without a scratch.", "His hands did. I bought the rest by the pound."],
  temple_sweat: ["Coach Brick", "It was a clean fight. Everybody wore gloves.", "Rubber gloves, Coach. They brought a mop and a roll of plastic."],
  west_wreck: ["Union rep", "Foreman got flattened by his own wrecking ball.", "Ball’s been pawned since Easter. Somebody swung a sack of doorknobs."],
  last_hymn: ["Sister Pat", "Choirmaster went out singing. Held that note a solid minute.", "That was a car alarm. He went out begging for his mum."],
};

const ads = {
  cab: ["Double Park Cabs", "Blood on the seat? That’s a second passenger."],
  bells: ["Six Bells Bakery", "Show us your stitches. Every sixth roll is on the house."],
  doyle: ["Doyle & Sons", "Ask about our family plot. Check the names before you sign."],
  books: ["Blue Monday Accounts", "We keep your books. You keep your kneecaps."],
  medic: ["Last Resort", "Bring your medic for a night off. We boil the towels between guests."],
  heavy: ["Big Al’s Tailoring", "Split another jacket bracing for impact? Try our stretch Kevlar."],
  gunner: ["Brass Exchange", "Paid by the round? Bring your empties. We’ll sell ’em right back."],
  solo: ["The Rusty Nail", "Drinking alone? Hire a friend. Pay up front in case it’s a short friendship."],
  heat: ["City Laundry", "The cops know what you wore. We do shirts, sheets and inconvenient stains. Cash only."],
} as const;
type Spot = [caller: string, alibi: string, sponsor: keyof typeof ads];

function booking(hand?: UnitPublic): Spot {
  switch (hand?.portrait) {
    case "goon-f-09": return ["Cab 12", "Della left the meter on.", "cab"];
    case "goon-f-10": return ["The baker", "Inez was here stitching up a split lip.", "bells"];
    case "goon-f-11": return ["Exchange operator", "Mags cut me off halfway through a dirty call.", "doyle"];
    case "goon-f-12": return ["Twister coat check", "Zoya’s got three sets of figures.", "books"];
  }
  switch (hand?.trade) {
    case "medic": return ["Night nurse", "I got a different story in triage.", "medic"];
    case "heavy": return ["Door guy", "I heard it from the big shoulders at the bar.", "heavy"];
    case "gunner": return ["Range officer", "Your gunner told it different.", "gunner"];
    default: return ["Vince’s barback", "I got ears on both ends of the bar.", "solo"];
  }
}

export type Drop = "rat" | "one" | "two" | "meter" | "chair" | keyof typeof ads;
export interface Cut {
  label: string;
  text: string;
  drop?: Drop;
}
export interface Show {
  title: string;
  cuts: Cut[];
  calls: [Cut, Cut];
  backed?: Cut;
}

function record(s: WorldSnapshot, hand: UnitPublic | undefined, job: MissionId | undefined,
                newLoss: boolean, previous?: Cut): Show {
  const boss = s.units.find(u => u.posseId === s.you.posseId && u.isPlayerLeader)?.name ?? "the boss";
  const [caller, alibi, sponsor] = booking(hand);
  const dead = newLoss ? s.memorials[0] : undefined;
  const title = job ? MISSIONS[job].title : dead ? "Empty chair" : "Open phones";
  const subject = hand ? `${boss} and ${hand.name}` : boss;
  const [witness, first, second] = job ? stories[job] : dead
    ? ["Vince", `${dead.name} never paid that tab. I’m framing it.`, "It’s paid. Turn the bill over. That’s a thank-you note, you sentimental bastard."]
    : hand
      ? ["Vince", `${hand.name} signed on for loyalty. Didn’t even ask what it paid.`, "Loyalty my ass. I saw the envelope. Took two hands to lift it."]
      : ["Vince", `${boss} works alone. Always has. Makes splitting the take easy.`, "Alone? There’s four more in the trunk. They’re waiting for a reference from Rita Fix."];
  const calls: [Cut, Cut] = [
    { label: `Line 1 · ${witness}`, text: first, drop: "one" },
    { label: `Line 2 · ${caller}`, text: `${alibi} ${second}`, drop: "two" },
  ];
  const pay = s.missionDebrief;
  let lead = dead ? "Vince put a glass upside down on the bar. Phones are open."
    : "Who’s riding with whom tonight? Rita’s got work and Vince has mouths to feed.";
  if (job && s.missionSetback) {
    lead = s.missionSetback.outcome === "failed"
      ? "Rita says the job went belly up. Ambulance crew says it went beautifully."
      : "Walked off the job. Rita tore up the check. Now everybody’s claiming they finished it.";
  } else if (job && pay) {
    lead = pay.vaultCash ? "Somebody cracked the Doyle safe. Ma’s offering a reward for the combination."
      : pay.flashCash ? "Lights out. Six witnesses saw the flash. Funny how they saw everything after it, too."
      : pay.replay ? "Same gig again. Half the witnesses are quoting last week’s paper."
      : pay.rank === "S" ? `In and out in ${pay.elapsedSeconds} seconds. Nobody dropped. The undertaker wants a recount.`
      : pay.bonuses.some(b => b.id === "clean" && !b.eligible) ? "Rita crossed out the clean bonus. Somebody call the mop guy."
      : "Rita paid up. Now the neighborhood wants its cut.";
  }
  const cuts: Cut[] = [{ label: "Dot · Night desk", text: `${subject}. ${lead}`, drop: "rat" }];
  if (previous) cuts.push({ label: "Dot · Last night’s gospel", text: `You backed ${previous.label}. Now every cabbie in town swears it happened. “${previous.text}”`, drop: "meter" });
  cuts.push(...calls);
  if (dead) cuts.push({ label: "Dot · Last call", text: `For ${dead.name}. ${dead.epitaph} Keep the stool free till closing.`, drop: "chair" });
  const drop = s.you.heat >= 40 ? "heat" : sponsor;
  const [business, pitch] = ads[drop];
  cuts.push({ label: `Paid spot · ${business}`, text: `${hand?.name ?? boss}, this one’s for you. ${pitch}`, drop });
  return { title, cuts, calls };
}

/** Local, bounded airchecks. Keep old tapes intact when a recruit dies or changes jobs. */
export class RadioDesk {
  tapes: Show[] = [];
  private lastJob = "";
  private roster = new Map<string, UnitPublic["trade"]>();
  private memorial?: string;
  private nextQuote?: Cut;

  takeCall(show: Show, choice: 0 | 1): void {
    show.backed = show.calls[choice];
    this.nextQuote = show.backed;
  }

  sync(s: WorldSnapshot): Show | undefined {
    const exit = s.missionSetback;
    const key = exit ? `${exit.tick}/${exit.missionId}/${exit.outcome}` : s.missionDebrief?.id ?? "";
    const hands = s.units.filter(u => u.posseId === s.you.posseId && u.kind === "goon" && u.alive);
    const memorial = s.memorials[0]?.id;
    const changed = hands.find(u => !this.roster.has(u.id) || this.roster.get(u.id) !== u.trade);
    if (this.tapes.length && key === this.lastJob && memorial === this.memorial &&
        !changed && this.roster.size === hands.length) return;
    const id = exit?.missionId ?? s.missionDebrief?.missionId;
    const job = key !== this.lastJob && id && Object.hasOwn(stories, id) ? id as MissionId : undefined;
    const hand = changed ?? hands.find(u => u.id === s.you.selectedUnitId) ?? hands.at(-1);
    const show = record(s, hand, job, memorial !== this.memorial, this.nextQuote);
    this.nextQuote = undefined;
    this.lastJob = key;
    this.roster = new Map(hands.map(u => [u.id, u.trade]));
    this.memorial = memorial;
    this.tapes.unshift(show);
    if (this.tapes.length > 5) this.tapes.pop();
    return show;
  }
}
