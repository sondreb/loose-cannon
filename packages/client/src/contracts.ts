import { FLASH, TICK_HZ, MISSIONS, SAFE_Y_MAX, type MissionId, type MissionOffer, type MissionRuntime, type WorldSnapshot } from "@loose-cannon/shared";
import "./contracts.css";
import { warmCrossfire } from "./crossfire";

function duration(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}

/** Call on each newly built job card. All rewards come from the server offer. */
export function decorateContractOffer(card: HTMLElement, offer: MissionOffer): void {
  const def = MISSIONS[offer.id as MissionId];
  const raid = !!def?.instance;
  const risk = !raid && (def?.hintY ?? 0) >= SAFE_Y_MAX;
  card.dataset.kind = raid ? "raid" : "street";
  card.querySelector(".job-type")!.textContent = raid ? "Private raid" : risk ? "Street · PvP" : "Street · Safe";
  if (risk) card.classList.add("danger");
  if (def?.id === "neon_crossfire") {
    card.classList.add("crossfire");
    card.querySelector(".job-type")!.textContent = "Midnight · Private shootout";
    void warmCrossfire();
  }
  if (offer.vaultCash) {
    card.classList.add("widows-cut");
    card.querySelector(".job-type")!.textContent = "Rita’s pick · Private raid";
    const stake = document.createElement("strong");
    stake.className = "vault-pitch";
    stake.textContent = `Safe +$${offer.vaultCash} · Survive the second fight`;
    card.querySelector(".job-blurb")!.after(stake);
  }
  // Vite can refresh the client while an older in-memory server is still running.
  if (Number.isFinite(offer.bonusCash) && Number.isFinite(offer.parSeconds)) {
    const details = document.createElement("p");
    details.className = "contract-offer-bonuses";
    details.textContent = `+$${offer.bonusCash} in ${duration(offer.parSeconds)} · +$${offer.bonusCash} if nobody drops`;
    card.querySelector(".job-offer-foot")?.before(details);
  }
  if (offer.replay) {
    const replay = document.createElement("span");
    replay.className = "contract-replay";
    replay.textContent = `REPEAT RAID · CASH ONLY${offer.bestRank ? ` · BEST ${offer.bestRank}` : ""}`;
    card.querySelector("h3")!.after(replay);
    const button = card.querySelector<HTMLButtonElement>(".job-accept");
    if (button) button.textContent = "RUN AGAIN";
  }
}

export function resetContractFilters(offers: HTMLElement): void {
  const filters = document.querySelectorAll<HTMLButtonElement>("#contractFilters button");
  const cards = offers.querySelectorAll<HTMLElement>(".job-offer");
  const filter = (kind: string) => {
    for (const card of cards) card.hidden = kind !== "all" && kind !== card.dataset.kind;
    for (const btn of filters) btn.setAttribute("aria-pressed", String(kind === btn.dataset.filter));
    offers.scrollTop = 0;
  };
  for (const btn of filters) {
    const kind = btn.dataset.filter!;
    const count = kind === "all" ? cards.length : offers.querySelectorAll(`[data-kind="${kind}"]`).length;
    btn.textContent = `${kind === "all" ? "All jobs" : kind === "raid" ? "Raids" : "Street jobs"} · ${count}`;
    btn.disabled = count === 0;
    btn.onclick = () => filter(kind);
  }
  filter("all");
}

export function missionStage(m: MissionRuntime): string {
  if (m.vault?.stage === "choice") return "CHOICE";
  if (m.vault?.stage === "alarm") return "ALARM";
  if (m.phase === "extract") return "CLEAR";
  return m.instanced ? "RAID" : "JOB";
}

/** Current payout estimate. Only the server awards a payday on completion. */
export function missionTake(m: MissionRuntime): number {
  const secured = m.vault?.stage === "secured" ? m.vault.cash : 0;
  return m.rewardCash + secured + (m.flash?.earned ? FLASH.bonus : 0) + (m.bonuses ?? []).reduce((n, b) => n + (b.eligible ? b.cash : 0), 0);
}

const bonusRoot = document.getElementById("contractBonuses")!;
const receiptRoot = document.getElementById("contractReceipt")!;
const orders = document.getElementById("missionOrders")!;
let lastBonusKey = "";
let lastReceiptId = "";
let lastOrderKey = "";

function order(name: string, label: string): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.order = name;
  button.textContent = label;
  orders.append(button);
  return button;
}

function message(text: string): void {
  const copy = document.createElement("p");
  copy.textContent = text;
  orders.append(copy);
}

/** Keep buttons in place during movement, countdown ticks and shared keypad input. */
function renderOrders(s: WorldSnapshot): void {
  const m = s.mission;
  if (!m) {
    lastOrderKey = "";
    return;
  }
  const v = m.vault;
  const location = m.hintX != null && m.hintY != null;
  const canFire = m.targetUnitId && (m.instanced || !s.you.inSafeZone);
  const key = [m.id, m.phase, missionTake(m), v?.stage, v?.near, v?.cash, v?.code.join(""), v?.loud,
    !!m.flashAim, !!m.flash, location, canFire, m.targetUnitId, s.you.insideBuildingId, s.you.inSafeZone].join("/");
  if (key !== lastOrderKey) {
    lastOrderKey = key;
    orders.replaceChildren();
    orders.dataset.stage = v?.stage ?? m.phase;
    if (v?.stage === "choice") {
      if (v.near) {
        const plate = document.createElement("div");
        plate.className = "hearse-plate";
        plate.setAttribute("aria-label", "Hearse plate " + v.code.join(" "));
        for (const digit of v.code) {
          const slot = document.createElement("span");
          slot.textContent = String(digit);
          plate.append(slot);
        }
        orders.append(plate);
        for (const digit of [1, 2, 3]) order("digit", String(digit)).dataset.digit = String(digit);
        message(`Match the plate for +$${v.cash}. Wrong digit = one more gunman.`);
      } else {
        message("Take the money or crack the safe and fight security.");
        order("vault", `Walk to safe +$${v.cash}`);
      }
    } else if (v?.stage === "alarm") {
      message(v.loud ? "Wrong code. Extra gunman. Kill the cleanup crew." : "Safe open. Kill the cleanup crew to unlock the exit.");
    } else if (v?.stage === "secured") {
      message(`Vault cash +$${v.cash}. Get the hell out.`);
    }
    if (m.phase === "extract" && location) {
      order("exit", `Extract $${missionTake(m)}${m.exitHot ? " · War zone outside" : ""}`);
    } else if (canFire) {
      const target = s.units.find(u => u.id === m.targetUnitId);
      order("fire", target ? `Focus fire · ${target.name}` : "Focus fire on target");
    } else if (location && !s.you.insideBuildingId) {
      const kind = MISSIONS[m.id as MissionId]?.objectives[0]?.kind;
      const warning = m.hintY! >= SAFE_Y_MAX && s.you.inSafeZone ? " · PvP" : "";
      if (kind === "interact_prop") order("interact", "Walk to crate & smash" + warning);
      else order("move", (kind === "hold" ? "Walk to hold point" : "Track the mark") + warning);
    }
    if (m.flashAim && canFire) order("flash", "");
    if (m.flash || m.flashAim && canFire) {
      const info = document.createElement("span");
      info.className = "flash-info";
      orders.append(info);
    }
  }
  const flash = m.flash;
  const info = orders.querySelector<HTMLElement>(".flash-info");
  const button = orders.querySelector<HTMLButtonElement>('[data-order="flash"]');
  if (button && m.flashAim) {
    const label = "G · Flash " + m.flashAim.count + (m.flashAim.count === 1 ? " target" : " targets");
    if (label !== button.textContent) button.textContent = label;
    button.title = "One flashbang per raid. Stun the largest cluster for " + FLASH.duration / TICK_HZ + "s.";
    button.disabled = !s.you.orders?.engaged;
  }
  if (info) {
    const n = flash?.stunned?.length ?? 0;
    const left = flash ? (flash.burstAt + FLASH.duration - s.tick) / TICK_HZ : 0;
    const text = !flash ? "Stun 2+, drop one while stunned · +$" + FLASH.bonus
      : flash.earned ? "Lights Out · +$" + FLASH.bonus + " at extraction"
      : !flash.stunned ? "Flashbang out!"
      : !n ? "They dodged the flash"
      : left > 0 && canFire ? n + " stunned · " + left.toFixed(1) + "s" + (n > 1 ? " · Drop one!" : "")
      : "Flashbang spent";
    if (text !== info.textContent) info.textContent = text;
    info.classList.toggle("paid", !!flash?.earned);
  }
  if (v?.stage === "choice" && v.near) {
    const plate = orders.querySelector(".hearse-plate")!;
    if (plate.getAttribute("data-entered") !== String(v.entered)) {
      plate.setAttribute("data-entered", String(v.entered));
      [...plate.children].forEach((slot, i) => {
        slot.classList.toggle("entered", i < v.entered);
        slot.classList.toggle("next", i === v.entered);
      });
    }
  }
}

/** Call after the existing mission/job HUD renders on each snapshot. */
export function renderContractStatus(snapshot: WorldSnapshot): void {
  renderOrders(snapshot);
  if (bonusRoot) {
    const mission = snapshot.mission;
    const key = JSON.stringify(mission?.bonuses ?? []);
    if (key !== lastBonusKey) {
      lastBonusKey = key;
      bonusRoot.replaceChildren();
      for (const bonus of mission?.bonuses ?? []) {
        const row = document.createElement("div");
        row.className = `contract-bonus ${bonus.eligible ? "eligible" : "missed"}`;
        row.title = bonus.id === "clean" ? "Keep your starting crew: nobody killed, dismissed, or downed. Healing cannot restore this bonus." : "Optional bonus deadline. The main job stays active when time runs out.";
        const name = document.createElement("span");
        name.textContent = bonus.id === "quick" ? (bonus.timeLeft != null && bonus.eligible ? duration(bonus.timeLeft) : "Fast") : "No downs";
        const value = document.createElement("strong");
        value.textContent = bonus.eligible ? `+$${bonus.cash}` : "MISSED";
        row.append(name, value);
        bonusRoot.append(row);
      }
    }
  }
  const result = snapshot.missionDebrief;
  if (receiptRoot && result && result.id !== lastReceiptId) {
    lastReceiptId = result.id;
    receiptRoot.classList.remove("hidden");
    receiptRoot.replaceChildren();
    const rank = document.createElement("strong");
    rank.className = "contract-rank";
    rank.dataset.rank = result.rank;
    rank.textContent = result.rank;
    const copy = document.createElement("div");
    const heading = document.createElement("strong");
    heading.textContent = `LAST PAYDAY · ${result.title}`;
    const money = document.createElement("p");
    money.textContent = `$${result.totalCash} paid · ${duration(result.elapsedSeconds)} · +${result.rewardRep} rep`;
    const breakdown = document.createElement("small");
    const safe = result.vaultCash ? ` · Safe +$${result.vaultCash}` : "";
    const flash = result.flashCash ? ` · Lights Out +$${result.flashCash}` : "";
    breakdown.textContent = `Base $${result.baseCash}${safe}${flash} · Bonuses +$${result.bonusCash - (result.vaultCash ?? 0) - (result.flashCash ?? 0)} · ${result.bonuses.map((b) => `${b.eligible ? "✓" : "×"} ${b.id === "quick" ? "Fast" : "Clean"}`).join(" · ")}`;
    copy.append(heading, money, breakdown);
    receiptRoot.append(rank, copy);
  } else if (receiptRoot && !result) {
    receiptRoot.classList.add("hidden");
    lastReceiptId = "";
  }
}
