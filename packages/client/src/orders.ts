import {
  activeTicks, CALL_HIRE_COST, crewRank, TICK_HZ, TRADES, TRADE_IDS,
  type ClientMessage, type WorldSnapshot, type UnitPublic,
} from "@loose-cannon/shared";
import "./orders.css";

const marks = { gunner: "➤", heavy: "⬟", medic: "✚" };

export function renderTrades(host: HTMLElement, unit: UnitPublic, s: WorldSnapshot, send: (msg: ClientMessage) => void) {
  const count = unit.takedowns ?? 0;
  const rank = crewRank(count);
  const panel = document.createElement("section");
  panel.className = "trade-panel";
  const editable = !!s.you.orders?.canAssign && unit.alive;
  panel.innerHTML = `
    <header><b>${rank.title} · ${count} takedown${count === 1 ? "" : "s"}</b>
      <span>${rank.power ? "+" + rank.power + "% damage" : "First promotion at 3"}${rank.next === 8 ? " · Next at 8" : ""}</span></header>
    <div class="trade-grid"></div>
    <p>${editable ? "Choose a job. Matching jobs share one cooldown." : "Change jobs on safe ground."} A downed specialist can't give orders.</p>`;
  for (const id of TRADE_IDS) {
    const t = TRADES[id];
    const active = unit.trade === id;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.dataset.trade = id;
    btn.className = "trade-card";
    btn.setAttribute("aria-pressed", String(active));
    btn.setAttribute("aria-label", "Assign " + t.name);
    btn.disabled = !editable;
    btn.innerHTML = `<i class="trade-art"></i>
      <strong>${t.name}${active ? " ✓" : ""}</strong>
      <span>${t.trait}</span>
      <b>${marks[id]} ${t.key} · ${t.order}${t.duration ? " · " + t.duration + "s" : ""}</b>
      <span>${t.effect}${id === "medic" ? " Use within 6s of a hit." : ""}</span>`;
    btn.onclick = () => { if (!active) send({ type: "posse.trade", unitId: unit.id, trade: id }); };
    panel.querySelector(".trade-grid")!.append(btn);
  }
  const trade = s.you.orders?.hire;
  if (trade) {
    const hire = document.createElement("button");
    hire.type = "button";
    hire.className = "vince-hire";
    hire.dataset.trade = trade;
    hire.disabled = s.you.cash < CALL_HIRE_COST;
    hire.innerHTML = `<b>+ Hire ${TRADES[trade].name} · $${CALL_HIRE_COST}</b><span>Vince sends backup · $${s.you.cash} on hand</span>`;
    hire.onclick = () => send({ type: "posse.hire", trade });
    panel.append(hire);
  }
  host.append(panel);
}

export function createOrders(send: (msg: ClientMessage) => void, cue: () => void) {
  const game = document.getElementById("game")!;
  const call = document.createElement("button");
  call.type = "button";
  call.id = "callRita";
  call.hidden = true;
  call.title = "Call Rita for contracts (J)";
  call.innerHTML = '<b>JOBS</b><span>Call Rita</span><kbd>J</kbd>';
  document.getElementById("rexLaunch")!.after(call);
  call.onclick = () => { if (!call.hidden) send({ type: "jobBoard.call" }); };

  const strip = document.createElement("section");
  strip.id = "crewOrders";
  strip.hidden = true;
  strip.setAttribute("aria-label", "Crew orders");
  const note = document.createElement("div");
  note.setAttribute("role", "status");
  strip.append(note);
  game.append(strip);
  const buttons = TRADE_IDS.map(id => {
    const def = TRADES[id];
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.trade = id;
    button.innerHTML = `<i class="trade-art"></i><kbd>${def.key}</kbd><strong>${def.order}</strong><small></small><em></em>`;
    button.onclick = () => { if (!strip.hidden && !button.disabled) send({ type: "posse.order", trade: id }); };
    strip.append(button);
    return { button, label: button.querySelector("small")!, def, id };
  });
  let seen = -1;
  return {
    hotkey(code: string) {
      if (code === "KeyJ" && !call.hidden) { call.click(); return true; }
      if (strip.hidden) return false;
      if (code === "KeyG") {
        const flash = document.querySelector<HTMLButtonElement>('#missionOrders [data-order="flash"]');
        flash?.click();
        return !!flash;
      }
      const cmd = buttons.find(b => code === "Key" + b.def.key);
      cmd?.button.click();
      return !!cmd;
    },
    sync(s: WorldSnapshot) {
      const o = s.you.orders;
      call.hidden = !o?.canAssign || !!(s.you.insideBuildingId || s.dialogue || s.shop || s.jobBoard ||
        s.stash || s.mission || s.shootout || s.memorialOpen);
      strip.hidden = !o?.engaged;
      if (!o || strip.hidden) return;
      const crew = s.units.filter(u => u.posseId === s.you.posseId && u.alive && !u.incapacitated);
      for (const { button, label, def, id } of buttons) {
        const hand = crew.find(u => u.trade === id);
        const remaining = (o.readyAt[id] ?? 0) - s.tick;
        const active = activeTicks(o.readyAt, id, s.tick);
        const wait = Math.max(remaining, o.lockUntil - s.tick);
        const unavailable = id === "medic" && !o.canPatch;
        button.disabled = !hand || wait > 0 || unavailable;
        button.classList.toggle("live", active > 0);
        button.classList.toggle("vacant", !hand);
        button.style.setProperty("--fill", (active > 0 ? active / (def.duration * TICK_HZ)
          : 1 - Math.max(0, remaining) / (def.cooldown * TICK_HZ)) * 100 + "%");
        button.title = hand ? hand.name + " · " + def.effect : "Assign a " + def.name + " in Edit Crew (C)";
        const sub = active > 0 ? "Live " + (active / TICK_HZ).toFixed(1) + "s"
          : !hand ? "No " + def.name : wait > 0 ? Math.ceil(wait / TICK_HZ) + "s"
          : unavailable ? "Need a hit" : id === "medic" ? "+35 HP" : id === "heavy" ? "½ damage" : "+50% rate";
        if (label.textContent !== sub) label.textContent = sub;
      }
      const event = o.last;
      const fresh = event && s.tick - event.tick < 2 * TICK_HZ;
      note.hidden = !fresh;
      if (fresh && event.tick !== seen) {
        seen = event.tick;
        note.dataset.trade = event.trade;
        note.textContent = event.caller + " · " + (event.patient
          ? event.patient + " +" + event.healed + " HP"
          : event.trade === "heavy" ? "Get your heads down!" : "Give ’em hell!");
        cue();
      }
    },
  };
}
