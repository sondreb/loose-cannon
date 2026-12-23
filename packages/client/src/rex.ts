import { SHOOTOUT_WAVES, type ClientMessage, type WorldSnapshot } from "@loose-cannon/shared";
import "./rex.css";

type Action = Extract<ClientMessage, { type: "shootout" }>["action"];

/** Keep the cinema UI tied to authoritative wave changes, even on a wipe. */
export function createRex(send: (action: Action) => void) {
  const game = document.getElementById("game")!;
  const launch = document.createElement("button");
  launch.id = "rexLaunch";
  launch.hidden = true;
  launch.setAttribute("aria-label", "Double Feature · REX shootout");
  launch.innerHTML = `<b>REX</b><span>Shootout</span><small>Up to $${SHOOTOUT_WAVES.at(-1)!.cash}</small>`;
  document.getElementById("possePanel")!.append(launch);

  const strip = document.createElement("section");
  strip.id = "rexStrip";
  strip.hidden = true;
  strip.innerHTML = `<div aria-live="polite"><strong></strong><span></span></div><button>Quit</button>`;
  const modal = document.createElement("dialog");
  modal.id = "rexDialog";
  modal.setAttribute("aria-labelledby", "rexHeading");
  modal.innerHTML = `
    <img src="/art/double-feature.webp" alt="Double Feature" width="1200" height="600">
    <div class="rex-copy">
      <header>REX Cinema <span></span></header>
      <h2 id="rexHeading"></h2>
      <p></p>
      <ol>${SHOOTOUT_WAVES.map(w => `<li>${w.title}<b>$${w.cash}</b></li>`).join("")}</ol>
      <p class="rex-risk"></p>
      <footer><button id="rexBack"></button><button id="rexGo"></button></footer>
    </div>`;
  game.append(strip, modal);
  const back = modal.querySelector<HTMLButtonElement>("#rexBack")!;
  const go = modal.querySelector<HTMLButtonElement>("#rexGo")!;
  let mode: "start" | "choice" | "quit" = "start";
  let last: WorldSnapshot | null = null;
  let intermission = 0;
  function present(kind: typeof mode) {
    const s = last!;
    const r = s.shootout;
    const choice = kind === "choice", quit = kind === "quit";
    mode = kind;
    modal.dataset.mode = mode;
    modal.querySelector("header span")!.textContent = choice ? "Intermission" : quit ? "Walk away" : "Solo crew · 3 rounds";
    modal.querySelector("h2")!.textContent = choice ? `$${r!.pot} in the bag.`
      : quit ? "Leave empty-handed?" : "The projectionist wants his cut.";
    modal.querySelector("p")!.textContent = choice
      ? r!.wave === 1 ? "Lou’s out cold. Both ushers just clocked in." : "The director’s here. She brought a shotgun. Better check your ammo."
      : quit ? "You keep your injuries and lose the whole take."
      : "Take out the bastards shaking down the REX. Cash out between rounds or risk it all on the next one. You shoot first.";
    const crew = s.units.filter(u => u.posseId === s.you.posseId && u.alive);
    const hp = crew.reduce((sum,u) => sum + Math.max(0, u.health), 0);
    const max = crew.reduce((sum,u) => sum + u.maxHealth, 0);
    modal.querySelector(".rex-risk")!.textContent = choice
      ? `Crew HP ${Math.round(hp)}/${max} · No healing between rounds. A wipe costs your take, pocket cash and carried gear.`
      : quit ? "" : "No healing between rounds. Dead goons stay dead. A wipe costs your pocket cash and carried gear. Your stash is safe.";
    modal.querySelectorAll("li").forEach((li,i) => {
      li.classList.toggle("cleared", choice && i < r!.wave);
      li.classList.toggle("next", i === (choice ? r!.wave : 0));
    });
    back.textContent = choice ? `Take $${r!.pot}` : quit ? "Stay" : "Back";
    go.textContent = choice ? `Risk it for $${r!.nextPot}` : quit ? "Forfeit" : "Enter the REX";
    modal.showModal();
    back.focus({preventScroll:true});
  }
  launch.onclick = () => present("start");
  strip.querySelector("button")!.onclick = () => present("quit");
  modal.oncancel = e => { if (mode === "choice") e.preventDefault(); };
  back.onclick = () => {
    if (mode === "choice") send("bank");
    modal.close();
  };
  go.onclick = () => {
    send(mode === "choice" ? "push" : mode);
    modal.close();
  };
  return {
    get available() { return !launch.hidden && !modal.open; },
    show() { present("start"); },
    get open() { return modal.open; },
    close() { modal.close(); },
    sync(s: WorldSnapshot) {
      const prev = last?.shootout;
      last = s;
      const r = s.shootout;
      launch.hidden = s.shootout !== null || !!(s.you.insideBuildingId || !s.you.inSafeZone ||
        s.you.respawnIn || s.you.partyId || s.mission || s.dialogue || s.memorialOpen ||
        s.you.action === "ALERT" || s.you.action === "DOWNED");
      strip.hidden = !r || r.phase === "choice";
      game.classList.toggle("in-rex", !!r);
      if (r?.phase !== "choice") window.clearTimeout(intermission);
      if (!r) {
        if (prev || launch.hidden) modal.close();
        return;
      }
      if (r.phase === "choice") {
        if (prev?.phase !== "choice") {
          if (s.fx?.some(e=>e.burnVictim)) {
            intermission = window.setTimeout(()=>{
              if(last?.shootout?.phase==="choice") present("choice");
            }, 1550);
          } else present("choice");
        }
        return;
      }
      if (r.phase === prev?.phase && r.remaining === prev.remaining && r.wave === prev.wave) return;
      strip.querySelector("strong")!.textContent = `REX  ${r.wave}/${SHOOTOUT_WAVES.length}  ·  ${SHOOTOUT_WAVES[r.wave - 1].title}  ·  $${r.pot}`;
      strip.querySelector("span")!.textContent = r.phase === "ready"
        ? "You shoot first. Pick a rival in red."
        : `${r.remaining} still standing · Focus fire on a rival`;
    },
  };
}
