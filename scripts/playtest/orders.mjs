import { installSnapshotReader } from "./snapshots.mjs";
/** Exercise the real client/server path, including keyboard and touch. Also runs against a deployed bundle. */
import { chromium } from "playwright";
import { existsSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";

const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const mobile = process.argv.includes("--mobile");
const realm = "crew-" + Date.now().toString(36);
mkdirSync("playtest-out", {recursive:true});
const browser = await chromium.launch({
  executablePath: existsSync(edge) ? edge : undefined,
  args: ["--use-angle=swiftshader","--enable-unsafe-swiftshader"]
});
const page = await browser.newPage({
  viewport: mobile ? {width:390, height:844} : {width:1280, height:800},
  isMobile:mobile, hasTouch:mobile,
});
const errors = [];
page.on("pageerror", e => errors.push(e.message));
page.on("response", r => { if (r.status() >= 400) errors.push(r.url().split("?")[0]); });
page.setDefaultTimeout(12000);
const shot = name => page.screenshot({path:"playtest-out/crew-"+(mobile ? "phone-" : "desktop-")+name+".png"});
const click = async loc => {
  if (typeof loc === "string") loc = page.locator(loc);
  if (mobile) await loc.tap();
  else await loc.click();
};
const skill = id => '#crewOrders [data-trade="' + id + '"]';
const card = id => '.trade-card[data-trade="' + id + '"]';
try {
  // Read-only observation of the same frames the browser sees. All inputs use the actual HUD.
  await installSnapshotReader(page);
  await page.addInitScript(() => {
    localStorage.setItem("lc_onboard_v1", "1");
    const send = WebSocket.prototype.send;
    WebSocket.prototype.send = function(payload) {
      if (typeof payload === "string" && JSON.parse(payload).type === "auth") {
        this.addEventListener("message", e => {
          const m = window.readGameMessage(e);
          if (m.type === "snapshot") window.frame = m.data;
        });
      }
      return send.call(this, payload);
    };
  });
  await page.goto(process.env.PLAYTEST_URL ?? "http://localhost:5173");
  await page.locator("#nameInput").fill("Jo Quinn");
  await page.locator("#realmInput").fill(realm);
  await click("#joinBtn");
  await page.waitForFunction(() => window.frame?.you.orders);
  await page.waitForTimeout(650);
  await shot("street");
  if (mobile) {
    await click("#possePanelToggle");
    await click("#openFullEditor");
  } else await page.keyboard.press("c");
  await click(page.locator(".crew-roster-card").nth(1));
  await page.locator(card("heavy")+'[aria-pressed="true"]').waitFor();
  await click(card("medic"));
  await page.locator(card("medic")+'[aria-pressed="true"]').waitFor();
  await page.waitForTimeout(300);
  await shot("medic");
  await click(card("heavy"));
  await page.locator(card("heavy")+'[aria-pressed="true"]').waitFor();
  const cash = await page.evaluate(() => window.frame.you.cash);
  await click('.vince-hire[data-trade="medic"]');
  await page.waitForFunction(() => window.frame.units.some(u => u.trade === "medic"));
  assert.equal(await page.evaluate(() => window.frame.you.cash), cash - 200);
  await page.locator(".crew-roster-card").nth(2).waitFor();
  const faces = await page.locator(".crew-roster-card img").evaluateAll(images => images.map(img => img.src));
  assert.equal(new Set(faces).size, 3);
  await shot("team");
  await click("#crewEditorClose");
  if (mobile && await page.locator("#possePanel:not(.collapsed)").count()) await click("#possePanelToggle");
  if (mobile) await click("#callRita");
  else await page.keyboard.press("j");
  await click('[data-mission-id="widows_cut"]');
  await page.locator(skill("heavy")).waitFor();
  if (mobile) await click(skill("heavy"));
  else await page.keyboard.press("f");
  await page.waitForFunction(() => window.frame.you.orders.last?.trade === "heavy");
  assert.ok(await page.locator(skill("gunner")).isDisabled());
  await shot("brace");
  await click('[data-order="fire"]');
  await page.waitForFunction(() => window.frame.mission?.vault?.stage === "choice", null, {timeout:35000});
  await click('[data-order="vault"]');
  await page.waitForFunction(() => window.frame.mission.vault.near);
  const code = await page.evaluate(() => window.frame.mission.vault.code);
  for (const [i, digit] of code.entries()) {
    await click('[data-digit="' + digit + '"]');
    await page.waitForFunction(i => {
      const v = window.frame.mission.vault;
      return v.stage === "alarm" || v.entered > i;
    }, i);
  }
  assert.equal(await page.evaluate(() => window.frame.mission.vault.loud), false);
  if (mobile) await click(skill("gunner"));
  else await page.keyboard.press("q");
  await page.waitForFunction(() => window.frame.you.orders.last?.trade === "gunner");
  await click('[data-order="fire"]');
  await shot("blitz");
  await page.waitForFunction(() => window.frame.mission?.vault?.stage === "secured", null, {timeout:35000});
  await click('[data-order="exit"]');
  await page.waitForFunction(() => window.frame.missionDebrief);
  const result = await page.evaluate(() => window.frame.missionDebrief);
  assert.equal(result.vaultCash, 700);
  assert.deepEqual(errors, []);
  await shot("payday");
  console.log("CREW_OK", realm, result);
} catch (err) {
  await shot("failed").catch(() => {});
  console.error(errors, await page.evaluate(() => [window.frame?.mission, window.frame?.you.orders]));
  throw err;
} finally {
  await browser.close();
}
