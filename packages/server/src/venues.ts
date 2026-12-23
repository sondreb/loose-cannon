import { VENUE_SEARCH, VENUES, TICK_HZ, type DialogueState } from "@loose-cannon/shared";

type Venue = typeof VENUES[number];
export interface Customer {
  cash:number; stashCash:number; heat:number; rep:number;
  receipts?:Set<string>;
  nextSpin?:number;
}
type Hand = {alive:boolean; incapacitated?:boolean; health:number; stats:{maxHealth:number}};

const counters = {
  laundry: ["The cops describe your jacket in embarrassing detail. I can fix that.", "Scrub 15 heat · $60", "A laundry slip for twelve identical suits. All billed to City Hall."],
  rex_lobby: ["The ushers are skimming the till. Three rounds, up to $900. A wipe costs your gear and pocket cash.", "Start Double Feature · solo crew", "A torn ticket. The mayor booked the entire back row for his accountant."],
  last_resort: ["Beds by the hour. For an extra five bucks I’ll pretend I didn’t see the blood.", "Rest · +35 HP per standing hand · $45", "Room 12. The accountant left a suitcase with a casino tag."],
  lucky_7: ["Any pair returns your $10. Triples pay $90. Three sevens pay $150. The carpet keeps the rest.", "Spin the reels · $10", "A casino marker for one suitcase full of unmarked bills."],
  royal_palms: ["Discretion comes with the room. My courier runs cash straight to your Crash Pad.", "Send $100 to the stash", "The mayor signed for the suitcase. And tipped the bellhop a quarter."],
} satisfies Record<Venue["id"],string[]>;

const clues = {
  laundry: ["Laundry slip","The clerk saw twelve suits go into a single washer. The driver pocketed the receipt in a lint trap.",["Dryer door","Lint trap","Coin return"],1],
  rex_lobby: ["Torn ticket","The accountant tore up his ticket. Look behind the poster with the last word in DIE NOW, PAY LATER.",["NOW","DIE","LATER"],2],
  last_resort: ["Room register","Night clerk’s note · One floor. The accountant’s door number is a dozen.",["Room 12","Room 10","Room 14"],0],
  lucky_7: ["Casino marker","The pit boss kept the marker in a machine that rang like a church.",["Triple seven","Bar","Bell"],2],
  royal_palms: ["Signed delivery","The mayor never signs his name in public. His courier used the safe marked with his office.",["Treasury","Mayor","Sheriff"],1],
} as const;

export function investigate(v:Venue,p:Customer,choice?:string):DialogueState {
  const [title,clue,options,answer]=clues[v.id];
  const seen=p.receipts??=new Set();
  const d:DialogueState={npcId:VENUE_SEARCH.id,npcName:"City Hall file · "+title,text:clue,choices:[]};
  if(!seen.has(v.id) && choice==="search_"+answer){
    seen.add(v.id);
    d.text=counters[v.id][2];
    if(seen.size===VENUES.length){
      p.cash+=450;
      p.rep+=2;
      d.text+="\nFile complete. The Gazette pays $450 for the exclusive. +2 rep.";
    }
  } else if(!seen.has(v.id)){
    if(choice)d.text="Nothing there. "+clue;
    d.choices=options.map((label,i)=>({id:"search_"+i,label,tone:"business"}));
  } else d.text="Already in the file.";
  const remaining=VENUES.filter(s=>!seen.has(s.id));
  if(!d.choices.length && remaining.length)d.text+="\nStill missing · "+remaining.map(s=>s.name).join(", ");
  d.choices.push({id:"bye",label:"Step away",tone:"smooth"});
  return d;
}

export function counter(v:Venue, p:Customer, result?:string): DialogueState {
  const [pitch,service]=counters[v.id];
  const missing=VENUES.filter(s=>!p.receipts?.has(s.id));
  const choices:DialogueState["choices"]=[{id:"service",label:service,tone:"business"}];
  if (v.id==="royal_palms") choices.push({id:"collect",label:"Collect $100 from stash",tone:"business"});
  if (missing.length) choices.push({id:"receipt",label:p.receipts?.has(v.id) ? "Check remaining leads" :
    "Ask about the City Hall file · "+(VENUES.length-missing.length)+"/5 · $450 reward",tone:"smooth"});
  choices.push({id:"bye",label:"Leave the counter",tone:"smooth"});
  const status=v.id==="royal_palms" ? " · Stash $"+p.stashCash : v.id==="laundry" ? " · Heat "+Math.ceil(p.heat) : "";
  return {npcId:"clerk_"+v.id,npcName:v.host,text:(result??pitch)+"\nPocket $"+p.cash+status,choices};
}

// Caller verifies the active dialogue, layer, distance and offered choice.
export function serve(v:Venue,p:Customer,hands:Hand[],choice:string,tick:number):DialogueState {
  const reply=(text:string)=>counter(v,p,text);
  if(choice==="receipt"){
    if(p.receipts?.has(v.id)) return reply("Still missing · "+VENUES.filter(s=>!p.receipts?.has(s.id)).map(s=>s.name).join(", "));
    return reply(clues[v.id][1]+"\nClose this and search the row along the left wall.");
  }
  if(v.id==="royal_palms"){
    const deposit=choice==="service";
    if((deposit?p.cash:p.stashCash)<100) return reply("You’re short. I can only move $100 at a time.");
    p.cash+=deposit?-100:100;
    p.stashCash+=deposit?100:-100;
    return reply(deposit?"Your hundred is in the safe.":"Fresh from your safe. Don’t spend it all on evidence.");
  }
  if(v.id==="laundry"){
    if(p.heat<=0)return reply("You’re already clean. Save your money.");
    if(p.cash<60)return reply("Sixty bucks. Coins work too.");
    p.heat=Math.max(0,p.heat-15);
    p.cash-=60;
    return reply("I washed the jacket and burned the witness statement.");
  }
  if(v.id==="last_resort"){
    if(p.cash<45)return reply("No credit. The last guy paid in teeth.");
    let healed=0;
    for(const u of hands){
      if(!u.alive || u.incapacitated)continue;
      const gain=Math.max(0,Math.min(35,u.stats.maxHealth-u.health));
      u.health+=gain;
      healed+=gain;
    }
    if(!healed)return reply("Nobody needs a bed. Anyone down needs a doctor.");
    p.cash-=45;
    return reply("Crew recovered "+healed+" HP. Leave the towels.");
  }
  if(v.id==="lucky_7"){
    if((p.nextSpin??0)>tick)return reply("Let the reels stop first.");
    if(p.cash<10)return reply("Ten bucks minimum.");
    p.nextSpin=tick+TICK_HZ;
    const reels=Array.from({length:3},()=>["7","BAR","ACE","BELL","STAR"][Math.floor(Math.random()*5)]);
    const distinct=new Set(reels).size;
    const prize=distinct===1?(reels[0]==="7"?150:90):distinct===2?10:0;
    p.cash+=prize-10;
    return reply(reels.join("   ◆   ")+"\n"+(prize===10?"Pair. Stake returned.":prize?"Jackpot! +$"+prize:"House wins. −$10"));
  }
  return counter(v,p);
}
