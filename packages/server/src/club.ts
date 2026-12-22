import { CLUB_TRACKS, TICK_HZ, type ClubTrack, type DialogueState } from "@loose-cannon/shared";

export interface ClubPlayer {
  cash: number;
  clubTrack?: ClubTrack;
  hand?: { card: number; wins: number; pot: number };
  nextDeal?: number;
}

function button(id:string, label:string) {
  return {id, label, tone:"business" as const};
}

export function jukebox(p:ClubPlayer): DialogueState {
  const track = p.clubTrack ?? "neon";
  return {
    npcId:"club_jukebox", npcName:"The jukebox",
    text:`Now spinning “${CLUB_TRACKS[track].name}”. Pick a record for your crew. The lighting rig follows the music.`,
    choices:Object.entries(CLUB_TRACKS).map(([key,t]) => button(key, (key===track ? "♫  " : "")+t.name)),
  };
}

const ranks = ["2","3","4","5","6","7","8","9","10","J","Q","K","A"];
function draw(): number { return Math.floor(Math.random()*ranks.length); }

/** The wager and cards live on the server. Closing the window won't reroll a hand. */
export function highLow(p:ClubPlayer, tick:number, choice?:string): DialogueState {
  const d:DialogueState = {npcId:"club_cards",npcName:"High Low",text:"",choices:[]};
  const h = p.hand;
  let result = "";
  if (!h && choice==="deal" && (p.nextDeal??0)<=tick && p.cash>=25) {
    p.cash -= 25;
    p.hand = {card:draw(),wins:0,pot:25};
    p.nextDeal = tick+30*TICK_HZ;
  } else if (h && choice==="take" && h.wins) {
    result = `You pocket $${h.pot}. The house sends its regrets.`;
    p.cash += h.pot;
    p.hand = undefined;
  } else if (h && (choice==="higher" || choice==="lower")) {
    const next = draw();
    result = `${ranks[h.card]} → ${ranks[next]}.`;
    if (next===h.card) result += " Tie. Call it again.";
    else if ((next>h.card)===(choice==="higher")) {
      h.card = next;
      h.pot *= 2;
      if (++h.wins===3) {
        result += " Three straight! You take $200.";
        p.cash += h.pot;
        p.hand = undefined;
      }
    } else {
      result += " Bust. The house keeps the pot.";
      p.hand = undefined;
    }
  }
  if (p.hand) {
    const {card,pot,wins} = p.hand;
    d.text = `${result} Showing ${ranks[card]}. Pot $${pot} · ${wins}/3. Ace high, ties replay. Closing saves this hand.`.trim();
    d.choices = [button("higher","▲ Higher"),button("lower","▼ Lower")];
    if (wins) d.choices.push(button("take",`Take $${pot}`));
  } else {
    const wait = Math.ceil(((p.nextDeal??0)-tick)/TICK_HZ);
    d.text = result || "Bet $25. Guess higher or lower to double your pot. Cash out after a win or hit three for $200. Ace high, ties replay.";
    if (wait>0) d.text += ` Come back in ${wait}s for a fresh deck.`;
    else if (p.cash<25) d.text += " You need $25 to play.";
    else d.choices = [button("deal","Deal me in · $25")];
  }
  return d;
}
