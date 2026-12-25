import type { WorldSnapshot } from "@loose-cannon/shared";
import { RadioDesk, type Drop, type Show } from "./radioShow.js";
import { voice } from "./voice.js";
import "./radio.css";

const cues: Partial<Record<Drop, string>> = {
  rat: "You’re on 91.3, The Rat. I’m Dot, and I know you were home all night.",
  one: "Line one. What’d you see, honey?",
  two: "Oh, somebody on two says that’s bullshit.",
  meter: "Leave the meter running. We got another call.",
  chair: "That one’s for the empty chair. You know which one.",
};

export function createRadio(openChat: () => void) {
  const root = document.getElementById("ratRadio")!;
  const tune = document.getElementById("ratTune") as HTMLButtonElement;
  const mobile = document.getElementById("mobChat")!;
  const air = document.getElementById("ratAir")!;
  const tapes = document.getElementById("ratTapes") as HTMLSelectElement;
  const speaker = document.getElementById("ratSpeaker")!;
  const cue = document.getElementById("ratCue")!;
  const text = document.getElementById("ratText")!;
  const vote = document.getElementById("ratVote")!;
  const back = document.getElementById("ratBack") as HTMLButtonElement;
  const next = document.getElementById("ratNext") as HTMLButtonElement;
  const pause = document.getElementById("ratPause") as HTMLButtonElement;
  let desk = new RadioDesk();
  let show: Show | undefined;
  let index = 0;
  let timer: number | undefined;
  let night = false;
  let signOn = "";

  function flag(fresh: boolean) {
    for (const el of [tune, mobile]) el.classList.toggle("rat-new", fresh);
    tune.textContent = fresh ? "FM · NEW" : "91.3 FM";
  }

  function stop() {
    window.clearTimeout(timer);
    timer = undefined;
    voice.stopRadio();
  }

  function close() {
    if (!show) return;
    stop();
    root.hidden = true;
    show = undefined;
    tune.focus({ preventScroll: true });
  }

  function render() {
    if (!show) return;
    stop();
    const cut = show.cuts[index];
    back.disabled = index === 0;
    next.disabled = !cut;
    next.textContent = index === show.cuts.length - 1 ? "Vote ›" : "Next ›";
    vote.hidden = !!cut;
    if (!cut) {
      speaker.textContent = "Dot · Pick tomorrow’s gospel";
      cue.textContent = show.calls.map(c => c.label).join("   /   ");
      text.textContent = show.backed
        ? `You backed ${show.backed.label}. “${show.backed.text}”`
        : "Who do you believe? I’ll put their story on the next broadcast. Just between us.";
      pause.textContent = "Replay";
      return;
    }
    speaker.textContent = `${index + 1}/${show.cuts.length}   ${cut.label}`;
    cue.textContent = cut.drop ? cues[cut.drop] ?? "" : "";
    text.textContent = index === 0 && night && show === desk.tapes[0] ? signOn + cut.text : cut.text;
    if (cut.drop) voice.playRadio(cut.drop);
    pause.textContent = "Pause";
    const words = (cue.textContent + " " + text.textContent).split(/\s+/).length;
    timer = window.setTimeout(() => { index++; render(); }, Math.max(7800, words * 340));
  }

  // A new story mustn't interrupt a caller or change the selected tape mid-sentence.
  function options() {
    if (!show) return;
    const list = [...desk.tapes];
    if (!list.includes(show)) list.push(show);
    tapes.replaceChildren(...list.map((item, i) => new Option(
      `${i === 0 ? "Latest" : "Tape " + (i + 1)} · ${item.title}`, String(i), false, item === show,
    )));
    air.textContent = show !== list[0] ? (tune.classList.contains("rat-new") ? "NEW ↑" : "TAPE")
      : night ? "● LIVE" : "RERUN";
  }

  function play(item: Show) {
    show = item;
    index = 0;
    root.hidden = false;
    if (show === desk.tapes[0]) flag(false);
    options();
    render();
  }

  function toggle() {
    if (show) return close();
    if (!desk.tapes.length) return;
    openChat();
    play(desk.tapes[0]);
    pause.focus({ preventScroll: true });
  }

  tune.onclick = toggle;
  document.getElementById("ratClose")!.onclick = close;
  tapes.onchange = () => play(desk.tapes[tapes.selectedIndex] ?? show!);
  back.onclick = () => { index--; render(); };
  next.onclick = () => { index++; render(); };
  pause.onclick = () => {
    if (timer !== undefined) {
      stop();
      pause.textContent = "Resume";
    } else {
      if (index === show?.cuts.length) index = 0;
      render();
    }
  };
  function choose(line: 0 | 1) {
    if (!show) return;
    desk.takeCall(show, line);
    render();
  }
  document.getElementById("ratFirst")!.onclick = () => choose(0);
  document.getElementById("ratSecond")!.onclick = () => choose(1);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && timer !== undefined) pause.click();
  });

  return {
    get open() { return !!show; },
    toggle, close,
    reset() {
      close();
      desk = new RadioDesk();
      tapes.replaceChildren();
      speaker.textContent = cue.textContent = text.textContent = "";
      tune.disabled = true;
      flag(false);
    },
    sync(s: WorldSnapshot) {
      const fresh = desk.sync(s);
      const live = s.dayPhase === "night";
      if (live) {
        signOn = s.weather === "storm" ? "If the aerial takes another hit, tell Ma I quit smoking. "
          : s.weather === "rain" ? "Rain on the tin roof. Best time to move a safe. "
          : "Lights out downtown. We’re stealing power from the church. ";
      }
      if (!fresh && night === live) return;
      night = live;
      if (fresh) {
        flag(!tune.disabled);
        tune.disabled = false;
      }
      options();
    },
  };
}
