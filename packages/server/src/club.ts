import { CLUB_TRACKS, TICK_HZ, TRADES, type Regular, type ClubTrack, type DialogueState, type BarFight } from "@loose-cannon/shared";

export interface ClubPlayer {
  cash: number;
  clubTrack?: ClubTrack;
  hand?: { card: number; wins: number; pot: number };
  nextDeal?: number;
  regulars?: Map<string,GuestHistory>;
  boutNumber?: number;
}

interface GuestHistory {
  drink?:boolean;
  won?:boolean;
  fightAfter?:number;
  angryUntil?:number;
}

export function guestHistory(p:ClubPlayer,id:string):GuestHistory {
  const book=p.regulars ??= new Map();
  if(!book.has(id)) book.set(id,{});
  return book.get(id)!;
}

export const ROUND_COST=25, SIGNING_FEE=150;

export function conversation(p:ClubPlayer, guest:Regular, tick:number, walletAt:number, message?:string):DialogueState {
  const h=guestHistory(p,guest.id);
  const angry=(h.angryUntil??0)>tick;
  const offer=guest.trade && !angry ? TRADES[guest.trade].name : undefined;
  const greeting=angry ? "Keep your hands where I can see them." :
    h.drink ? "Back already? Pull up a chair." : guest.line;
  const choices=[button("guest_story","What’s your story?")];
  if (!angry && !h.drink) choices.push(button("guest_round",`Buy a drink · $${ROUND_COST} · −2 heat`));
  if (offer && h.drink) choices.push(button("guest_sign",`Recruit as ${offer} · $${SIGNING_FEE}`));
  if (tick>=walletAt) choices.push(button("guest_rob","Rob them · +8 heat"));
  if (tick>=(h.fightAfter??0)) choices.push(button("guest_fight","Start a bar fight · +4 heat"));
  const text=message ?? `“${greeting}”${offer && !h.drink ? "  Buy a drink to talk work." : ""}`;
  return {npcId:guest.id,npcName:guest.name,guest:true,text,choices};
}

const counters = {
  hook: { move:"duck", label:"Duck", hit:"You duck and land a body shot." },
  jab: { move:"parry", label:"Parry", hit:"You slap the jab aside and counter." },
  rush: { move:"step", label:"Sidestep", hit:"You step aside. They meet a bar stool." },
};
const attacks=Object.keys(counters) as BarFight["windup"][];

/** The server owns the next attack and score. Each move ID expires after one exchange. */
export function exchange(p:ClubPlayer,guest:Regular,d:DialogueState,choice:string):boolean {
  const h=guestHistory(p,guest.id);
  let result="";
  let fight=d.brawl;
  if (!fight) {
    p.boutNumber=(p.boutNumber??0)+1;
    fight=d.brawl={you:0,opponent:0,windup:"jab"};
  } else {
    const attack=counters[fight.windup];
    fight.landed=choice.endsWith("_"+attack.move);
    if (fight.landed) { fight.you++; result=attack.hit; }
    else { fight.opponent++; result="You take a hit. Try "+attack.label.toLowerCase()+" next time."; }
  }
  if (fight.you===3 || fight.opponent===3) {
    const won=fight.you===3;
    d.text=won ? "Venus rings the bell. “Anybody find a tooth, stick it in the tip jar.”"+(h.won?"":"  +1 rep") :
      "You wake up cheek to cheek with the carpet. Venus says it’s the cleanest date you’ve had in months.";
    d.choices=[];
    if (won && !h.won) {
      h.won=true;
      return true;
    }
    return false;
  }
  fight.windup=attacks[Math.floor(Math.random()*attacks.length)]!;
  d.text=result;
  const prefix="bout_"+p.boutNumber+"_"+(fight.you+fight.opponent)+"_";
  d.choices=Object.values(counters).map(c=>button(prefix+c.move,c.label));
  return false;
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
    result = `You pocket $${h.pot}. The dealer takes your wedding ring off the table and puts it back on your finger.`;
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
