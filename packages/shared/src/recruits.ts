import type { Trade } from "./crew.js";
import type { UnitStats } from "./protocol.js";
import type { ArmorId, WeaponId } from "./weapons.js";

/** Named recruits have a fixed face and history. Keep them out of the random hire pool. */
export type NamedPortrait = `goon-f-${"09" | "10" | "11" | "12"}`;
export interface Recruit {
  id: NamedPortrait;
  name: string;
  age: number;
  occupation: string;
  trade: Trade;
  fee: number;
  stats: UnitStats;
  weapon: WeaponId;
  armor: ArmorId;
  story: string;
  line: string;
}

export const RECRUITS: readonly Recruit[] = [
  {
    id:"goon-f-09", name:"Della ‘Double Park’ Price", age:39, occupation:"Getaway driver",
    trade:"gunner", fee:450, weapon:"uzi", armor:"none",
    stats:{aim:7,guts:5,muscle:4,brains:6,speed:9,maxHealth:95},
    story:"Della drove a pair of bank robbers straight to the precinct when they stiffed her on the fare. The cops kept the money and charged her for parking. She’s buying her old cab company back, one stolen car at a time.",
    line:"Anybody bleeds on the seats, I’m running the meter.",
  },
  {
    id:"goon-f-10", name:"Inez ‘Six Bells’ Vega", age:44, occupation:"Cutwoman",
    trade:"medic", fee:400, weapon:"pistol", armor:"leather",
    stats:{aim:6,guts:8,muscle:6,brains:8,speed:5,maxHealth:115},
    story:"Inez stitched up fighters at the Iron Temple. When a promoter paid her kid brother to stay down in the sixth, she took the money and bet it all on him getting up. He runs a bakery now. She still carries the needle.",
    line:"You get one good scar for free. After that, I charge by the inch.",
  },
  {
    id:"goon-f-11", name:"Mags ‘Blackout’ Doyle", age:35, occupation:"Circuit thief",
    trade:"heavy", fee:550, weapon:"shotgun", armor:"leather",
    stats:{aim:5,guts:7,muscle:9,brains:6,speed:4,maxHealth:125},
    story:"The Doyles sent Mags to cut the lights at a funeral. She found her own name on the coffin and a fat insurance policy in the glove box. Now she sleeps above the exchange and sends Ma a birthday card every year, postage due.",
    line:"If we’re doing the garage, leave the old bitch to me.",
  },
  {
    id:"goon-f-12", name:"Zoya ‘Blue Monday’ Moroz", age:52, occupation:"Club bookkeeper",
    trade:"gunner", fee:500, weapon:"tommy", armor:"none",
    stats:{aim:9,guts:5,muscle:4,brains:9,speed:5,maxHealth:90},
    story:"Zoya kept two sets of books for the Titty Twister. The third was for the dancers, who’d been getting shorted for years. Every Monday she collects an installment from the old owner. He’s getting very good at hiding.",
    line:"I brought receipts. And a hundred rounds of supporting evidence.",
  },
];
