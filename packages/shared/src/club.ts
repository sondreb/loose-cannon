/** The club occupies a private pocket beyond the quay, above the first pier. */
export const TWISTER = { x:160, y:2, w:13, h:12, rise:27 } as const;

export const DANCERS = [
  { key:"a", name:"Cherry Bomb", age:32, x:2.5, y:2.5, color:0xff4588,
    intro:"Buy me a little trouble, honey. I've got a whole closet full of alibis.",
    story:"I used to pick locks for the Brinks brothers. Then I saw what they paid the girl who distracted the guard. I changed departments." },
  { key:"b", name:"Sable Sin", age:31, x:2.25, y:5.4, color:0xffc344,
    intro:"Gold's my color. Green's my weakness. How much are we talking?",
    story:"Three years driving getaway cars. One night I left the boys outside the bank and kept the car. Best tip I ever got." },
  { key:"c", name:"Lola Cash", age:34, x:5.4, y:2.25, color:0xff424f,
    intro:"See that pole? Paid for it with a judge's divorce settlement. Wasn't even my divorce.",
    story:"I was a courthouse stenographer. I've heard every lie in this town twice. Third time I hear one, I charge admission." },
  { key:"d", name:"Nova Starr", age:32, x:2.25, y:8.35, color:0x29ffe4,
    intro:"The brass section owes me money. When I snap my fingers, watch how fast they come in.",
    story:"I booked jazz bands on the docks until a promoter skipped town with the door money. Now I own his sound system and half his teeth." },
  { key:"e", name:"Violet Vice", age:34, x:8.35, y:2.25, color:0xcc76ff,
    intro:"I do two shows a night. The first one's for the rent. The second one's for revenge.",
    story:"I used to paint fake masterpieces for a guy on Sunset Mile. He paid me in counterfeit bills. I painted his face on a wanted poster." },
] as const;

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
