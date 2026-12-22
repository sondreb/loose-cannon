import { REGULARS, TRADES, type DialogueState, type WorldSnapshot } from "@loose-cannon/shared";
import { castAsset, modelCrewSkin } from "./crewPortraits";
import { bossFightSheet } from "./modelSprites";
import { sfx } from "./audio";
import "./clubEncounter.css";

const attacks = {
  hook:"Wide hook",
  jab:"Straight jab",
  rush:"Shoulder rush",
};

/** One server-scored exchange at a time, with stable button positions. */
export function renderEncounter(card:Element, d:DialogueState, snap:WorldSnapshot) {
  const panel=document.getElementById("clubEncounter")!;
  const guest=d.guest && REGULARS.find(r=>r.id===d.npcId);
  const f=d.brawl;
  card.classList.toggle("is-regular",!!guest);
  card.classList.toggle("is-fight",!!f);
  panel.hidden=!guest;
  panel.replaceChildren();
  if (!guest) return;
  if (!f) {
    panel.textContent=guest.trade ? TRADES[guest.trade].name+" · Club regular" : "Club regular";
    return;
  }
  const player=snap.units.find(u=>u.isPlayerLeader && u.posseId===snap.you.posseId);
  const done=Math.max(f.you,f.opponent)===3;
  const banner=done ? (f.you===3 ? "You win" : "Knocked down") : "Incoming · "+attacks[f.windup];
  const chip=(label:string,points:number)=>`<div>${label}<span>${"●".repeat(points)}${"○".repeat(3-points)}</span></div>`;
  panel.innerHTML=`
    <div class="bout-score">${chip("YOU",f.you)}<b>FIRST TO 3</b>${chip(guest.name.split(" ")[0].toUpperCase(),f.opponent)}</div>
    <div class="bout-floor"><i class="boxer boss"></i><i class="boxer rival"></i></div>
    <div class="bout-call" aria-live="polite">${banner}</div>`;
  const left=panel.querySelector<HTMLElement>(".boss")!;
  const right=panel.querySelector<HTMLElement>(".rival")!;
  if(player) {
    const sheet=player.look && bossFightSheet(player.look);
    left.style.backgroundImage="url("+(sheet ?? castAsset(modelCrewSkin(player),"sprite"))+")";
    if(sheet) {
      left.style.backgroundPositionY="0px";
      left.style.backgroundSize="1200% 100%";
    }
  }
  right.style.backgroundImage="url("+castAsset(guest.portrait,"sprite")+")";
  if (f.landed!==undefined) {
    const [striker,target]=f.landed ? [left,right] : [right,left];
    striker.classList.add("strike");
    target.classList.add("reel");
    sfx.play(f.landed ? "hit" : "melee");
  }
}
