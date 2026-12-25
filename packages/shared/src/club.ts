import type { CrewPortrait } from "./portraits.js";
import type { Trade } from "./crew.js";

/** The club occupies a private pocket beyond the quay, above the first pier. */
export const TWISTER = { x:160, y:2, w:13, h:12, rise:27 } as const;

export const DANCERS = [
  { key:"a", name:"Cherry Bomb", age:32, x:2.5, y:2.5, color:0xff4588,
    intro:"My rates went up. Queen Fang takes a cut of every tip. The girls are passing a hat to put a hit on her.",
    story:"I used to pick locks for the Brinks brothers. Then I saw what they paid the girl who distracted the guard. I changed departments." },
  { key:"b", name:"Sable Sin", age:31, x:2.25, y:5.4, color:0xffc344,
    intro:"Gold's my color. Green's my weakness. How much are we talking?",
    story:"Three years driving getaway cars. One night I left the boys outside the bank and kept the car. Best tip I ever got." },
  { key:"c", name:"Lola Cash", age:34, x:5.4, y:2.25, color:0xff424f,
    intro:"See that pole? Paid for it with a judge's divorce settlement. Wasn't even my divorce.",
    story:"I was a courthouse stenographer. I've heard every lie in this town twice. Third time I hear one, I charge admission." },
  { key:"d", name:"Nova Starr", age:32, x:2.25, y:8.35, color:0x29ffe4,
    intro:"I told the trumpet player to wait for my cue. First man in this joint who’s ever asked me when to come in.",
    story:"I booked jazz bands on the docks until a promoter skipped town with the door money. Now I own his sound system and half his teeth." },
  { key:"e", name:"Violet Vice", age:34, x:8.35, y:2.25, color:0xcc76ff,
    intro:"I do two shows a night. The first one's for the rent. The second one's for revenge.",
    story:"I used to paint fake masterpieces for a guy on Sunset Mile. He paid me in counterfeit bills. I painted his face on a wanted poster." },
] as const;

export interface Regular {
  id:string;
  name:string;
  portrait:CrewPortrait;
  x:number;
  y:number;
  facing:number;
  floor?:boolean;
  trade?:Trade;
  line:string;
  story:string;
  toast:string;
}

export const REGULARS: readonly Regular[] = [
  {id:"guest_mac",name:"Mac Freight",portrait:"goon-m-05",x:4.22,y:9.45,facing:6,trade:"heavy",
    line:"Bad back, good hands. Don’t write that down. My divorce lawyer’s in here.",
    story:"I used to move pianos. Last one went up four flights with a dead man inside. I charged double. Son of a bitch had a grand of his own.",
    toast:"Here’s to ground floors. You need a heavy?"},
  {id:"guest_kit",name:"Kit Sparks",portrait:"goon-f-03",x:5.16,y:10.95,facing:0,
    line:"If the lights go out, it’s part of the act.",
    story:"I wired the stage. Before that, every time Cherry grabbed the pole the priest next door picked her up on his hearing aid.",
    toast:"To the electrician who finally grounded the pole."},
  {id:"guest_silk",name:"Silk Marino",portrait:"goon-m-03",x:12.38,y:4.39,facing:2,
    line:"I get two songs for a quarter. It’s a very special quarter.",
    story:"I pressed records before the plant shut down. Now I press my luck at High Low.",
    toast:"Cheers. If I win three straight, I’m buying this dump."},
  {id:"guest_val",name:"Val Stitch",portrait:"goon-f-06",x:12.16,y:7.34,facing:1,trade:"medic",
    line:"You’re walking straight. That puts you ahead of most of my patients.",
    story:"Last week two grooms got into it over the same stripper. I stitched them both up. Beautiful ceremony once we got the swelling down.",
    toast:"Medic for hire. I’ll keep your crew on their feet."},
  {id:"guest_oscar",name:"Oscar Odds",portrait:"goon-m-06",x:7.8,y:11.42,facing:4,
    line:"Look at that table. It owes me a washing machine.",
    story:"I wrote the racing column. Picked eleven winners in a row. On the twelfth I bought the horse.",
    toast:"To the horse. He’s got a better retirement plan than I do."},
  {id:"guest_min",name:"Minnie Midnight",portrait:"goon-f-02",x:4.86,y:6.32,facing:1,floor:true,
    line:"You know the steps or are you just here to wreck my shoes?",
    story:"I teach ballroom on Sundays. Half the boys in here pay me to lead. The other half pay me to keep that quiet.",
    toast:"One for the road. Two if you’re driving a stolen cab."},
  {id:"guest_leon",name:"Leon Brass",portrait:"goon-m-01",x:6.65,y:4.95,facing:1,floor:true,trade:"gunner",
    line:"I keep time. Usually in short bursts.",
    story:"My old band fired me for bringing a machine gun to rehearsal. They said to bring the Tommy.",
    toast:"Here’s to a louder gig. You got room for a gunner?"},
  {id:"guest_jo",name:"Jo Velvet",portrait:"goon-f-08",x:8.04,y:6.58,facing:0,floor:true,
    line:"Don’t tell the union I’m here. I called in sick.",
    story:"I sew the costumes. Sixteen hours on a dress Cherry gets out of in nine seconds. My old man’s been trying to beat her time for years.",
    toast:"To my old man. Nine seconds is usually his specialty."},
  {id:"guest_len",name:"Lenny Last Call",portrait:"goon-m-07",x:8.12,y:8.11,facing:2,floor:true,
    line:"I promised the missus I’d be home by ten. Didn’t say which ten.",
    story:"I run the coat check. Had a fella hand me his wedding ring last night. Ten minutes later his wife came in and checked hers.",
    toast:"Make it a double. I’m already late."},
];

export const CLUB_STATIONS = [
  {id:"club_jukebox", name:"Jukebox", x:TWISTER.x+11.6, y:TWISTER.y+2.4},
  {id:"club_cards", name:"High Low", x:TWISTER.x+10.7, y:TWISTER.y+7.2},
] as const;
export const CLUB_TRACKS = {
  neon: { name:"Neon Blackout", color:0xff339c },
  sunset: { name:"Sunset Mile", color:0xff963f },
  action: { name:"Neon Heist Run", color:0x29e6ff },
} as const;
export type ClubTrack = keyof typeof CLUB_TRACKS;

/** Solid L-shaped performance deck. Guests approach either lip from the floor. */
export function onStage(x:number, y:number): boolean {
  return x>=0 && y>=0 && x<9 && y<9 && (x<3 || y<3);
}
