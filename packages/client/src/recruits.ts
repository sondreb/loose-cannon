import { crewFaceUrl } from "./crewPortraits";
import { ARMORS, MAX_ACTIVE_GOONS, RECRUITS, TRADES, WEAPONS, type NamedPortrait, type WorldSnapshot } from "@loose-cannon/shared";
import "./recruits.css";

export function createRecruitBook(current: () => WorldSnapshot | null, sign: (id: NamedPortrait) => void) {
  const book = document.createElement("dialog");
  book.id = "recruitBook";
  book.setAttribute("aria-labelledby", "recruitTitle");
  book.innerHTML = `
    <header><h2 id="recruitTitle">Hire crew</h2><span></span>
      <button class="panel-close" id="recruitClose" type="button" aria-label="Close hire crew">×</button></header>
    <nav aria-label="Recruits">${RECRUITS.map(r => `
      <button type="button" data-recruit="${r.id}">
        <img width="60" height="60" alt="" src="${crewFaceUrl(r.id)}" loading="lazy">
        <span>${r.name.split(" ")[0]}<small></small></span>
      </button>`).join("")}</nav>
    <article></article>
    <footer><span role="status"></span><button id="signRecruit" type="button"></button></footer>`;
  document.getElementById("game")!.append(book);
  const tabs = Array.from(book.querySelectorAll<HTMLButtonElement>("nav button"));
  const details = book.querySelector("article")!;
  const action = book.querySelector<HTMLButtonElement>("#signRecruit")!;
  let selected = RECRUITS[0];
  let previous = "";

  function sync(s: WorldSnapshot) {
    if (!book.open) return;
    const { you } = s;
    const crew = s.units.filter(u => u.posseId === you.posseId);
    const signed = you.orders?.signed ?? [];
    const key = [selected.id, you.cash, you.orders?.canHire, ...signed, ...crew.map(u => u.id)].join("/");
    if (key === previous) return;
    previous = key;
    const status = (id: NamedPortrait) => !signed.includes(id) ? "" :
      crew.some(u => u.portrait === id) ? "On crew" : "Fallen";
    tabs.forEach((tab, i) => {
      const r = RECRUITS[i];
      tab.setAttribute("aria-pressed", String(r === selected));
      tab.querySelector("small")!.textContent = status(r.id) || TRADES[r.trade].name;
    });
    const { id, fee, name } = selected;
    const reason = status(id) || (crew.length >= MAX_ACTIVE_GOONS + 1 ? "Crew full"
      : !you.orders?.canHire ? "Meet on a safe street between jobs"
      : you.cash < fee ? "Need $" + (fee - you.cash) + " more" : "");
    book.querySelector("header span")!.textContent = "$" + you.cash.toLocaleString("en-US");
    book.querySelector("footer span")!.textContent = reason || "One life. No refunds.";
    action.disabled = !!reason;
    action.textContent = status(id) ? "Signed" : `Hire ${name.split(" ")[0]} · $${fee}`;
  }

  function show(r: typeof selected) {
    const s = current();
    if (!s) return;
    selected = r;
    const trade = TRADES[r.trade];
    const { aim, guts, muscle, brains, speed, maxHealth } = r.stats;
    details.innerHTML = `
      <img class="recruit-art" src="${crewFaceUrl(r.id)}" alt="${r.name}">
      <div class="recruit-file">
        <strong>${r.occupation} · ${r.age} · ${trade.name}</strong>
        <h3>${r.name}</h3>
        <p>${r.story}</p>
        <p class="recruit-quote">“${r.line}”</p>
        <div class="recruit-kit">${WEAPONS[r.weapon].name} · ${ARMORS[r.armor].name}</div>
        <div class="recruit-order"><b>${trade.order}</b> · ${trade.effect}</div>
        <dl>${Object.entries({ Aim:aim, Guts:guts, Muscle:muscle, Brains:brains, Speed:speed, HP:maxHealth })
          .map(([key,n]) => `<div><dt>${key}</dt><dd>${n}</dd></div>`).join("")}</dl>
      </div>`;
    details.scrollTop = 0;
    previous = "";
    if (!book.open) book.showModal();
    sync(s);
  }

  document.getElementById("browseRecruits")!.onclick = () => show(selected);
  book.querySelector<HTMLButtonElement>("#recruitClose")!.onclick = () => book.close();
  tabs.forEach((tab,i) => tab.onclick = () => show(RECRUITS[i]));
  action.onclick = () => sign(selected.id);
  return { sync, get open() { return book.open; }, close() { book.close(); } };
}
