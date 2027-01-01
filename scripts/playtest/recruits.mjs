/** Exercise recruitment, dossier, artwork and auto-upgrade on desktop and touch. */
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { existsSync, mkdirSync } from "node:fs";
import { RECRUITS } from "@loose-cannon/shared";

mkdirSync("playtest-out", {recursive:true});
const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const browser = await chromium.launch({
  executablePath:existsSync(edge) ? edge : undefined,
  args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]
});
async function play(mobile) {
  const label = mobile ? "touch" : "desktop";
  const page = await browser.newPage({
    viewport: mobile ? {width:390, height:844} : {width:1280, height:800},
    isMobile:mobile, hasTouch:mobile,
  });
  const errors = [], street = new Set();
  page.on("pageerror", e => errors.push(e.message));
  page.on("response", response => {
    const path = new URL(response.url()).pathname;
    if (response.status() >= 400) errors.push(path);
    if (path.includes("/sprites/models/")) street.add(path.split("/").pop());
  });
  page.setDefaultTimeout(15000);
  const shot = name => page.screenshot({path:"playtest-out/recruits-"+label+"-"+name+".png"});
  const click = sel => mobile ? page.locator(sel).tap() : page.locator(sel).click();
  try {
    await page.addInitScript(() => localStorage.setItem("lc_onboard_v1", "1"));
    await page.goto(process.env.PLAYTEST_URL ?? "http://localhost:5173");
    await page.locator("#nameInput").fill("Quinn");
    await page.locator("#realmInput").fill("cast-"+Date.now().toString(36));
    await click("#joinBtn");
    await page.waitForSelector("#callRita", {state:"attached"});
    await page.waitForSelector("#fieldAutoUpgrade:not([hidden])", {state:"attached"});
    if (mobile) {
      await click("#possePanelToggle");
      await click("#openFullEditor");
    } else await page.keyboard.press("c");
    for (const enabled of [false, true]) {
      await click("#crewAutoUpgrade");
      for (const id of ["fieldAutoUpgrade","crewAutoUpgrade"]) {
        await page.waitForSelector(`#${id}[aria-checked="${enabled}"]`, {state:"attached"});
      }
    }
    const hires = mobile ? RECRUITS.slice(2) : RECRUITS.slice(0,2);
    for (const r of hires) {
      await click("#browseRecruits");
      await click(`[data-recruit="${r.id}"]`);
      const cover = page.locator(".recruit-art");
      await cover.evaluate(img => img.decode());
      assert.equal((await cover.getAttribute("src")).split("?")[0], "/art/crew/"+r.id+".jpg");
      assert.ok((await page.locator("#recruitBook article").innerText()).includes(r.story));
      assert.ok((await page.locator("#signRecruit").innerText()).includes("$"+r.fee));
      assert.ok(await page.locator("#recruitBook").evaluate(el => el.scrollWidth <= el.clientWidth));
      await shot(r.id);
      await click("#signRecruit");
      await page.getByRole("status").filter({hasText:"On crew"}).waitFor();
      assert.equal(await page.locator("#signRecruit").isDisabled(),true);
      await click("#recruitClose");
      await page.waitForSelector(`[data-look="${r.id}"][data-weapon] [aria-label="Play idle animation"]:enabled`);
      await shot(r.id+"-model");
      await click("#crewEditorProfile img");
      await page.locator("#goonProfileName").filter({hasText:r.name}).waitFor();
      assert.equal(await page.locator(".goon-profile-backstory").textContent(),r.story);
      assert.ok(street.has(r.id+".webp"), "street sheet for " + r.id);
      if (mobile) await click("#goonProfileClose");
      else await page.keyboard.press("Escape");
      await page.waitForSelector("#goonProfileModal.hidden", {state:"attached"});
      await page.locator("#browseRecruits").waitFor();
    }
    // The starting hand occupies the first of four slots. A full crew can still read every file.
    const [last, reserve] = RECRUITS.filter(r => !hires.includes(r));
    await click("#browseRecruits");
    await click(`[data-recruit="${last.id}"]`);
    await click("#signRecruit");
    await page.locator("#recruitBook [role=status]").filter({hasText:"On crew"}).waitFor();
    await click(`[data-recruit="${reserve.id}"]`);
    assert.equal(await page.locator("#recruitBook [role=status]").textContent(), "Crew full");
    assert.ok(await page.locator("#signRecruit").isDisabled());
    if (mobile) await click("#recruitClose");
    else await page.keyboard.press("Escape");
    await click("#crewEditorClose");
    await shot("street");
    assert.deepEqual(errors,[]);
    console.log(label, hires.map(r => r.name).join(", "), "OK");
  } catch (e) {
    await shot("issue");
    console.error(errors.slice(0,5));
    throw e;
  } finally { await page.close(); }
}
try { await play(false); await play(true); } finally { await browser.close(); }
