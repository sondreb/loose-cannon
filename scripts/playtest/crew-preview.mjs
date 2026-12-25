/** Run against the local Vite client with node scripts/playtest/crew-preview.mjs.
 * Hold individual actor loads so even cached models exercise the switch races. */
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { chromium } from "playwright";

const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const browser = await chromium.launch({
  executablePath: existsSync(edge) ? edge : undefined,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({reducedMotion:"reduce"});
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.route("**/preview-test.html", route => route.fulfill({
    contentType:"text/html", body:'<main id="crewEditorModel"></main>',
  }));
  await page.route(/\/src\/tailor\.ts(?:\?t=\d+)?$/, route => route.fulfill({
    contentType:"text/javascript",
    body:`
      import * as real from "/src/tailor.ts?original";
      export { fitActor, disposeObject } from "/src/tailor.ts?original";
      export function loadActor(...args) {
        const gate = Promise.withResolvers();
        window.pending.push({
          succeed: () => gate.resolve(real.loadActor(...args)),
          fail: () => gate.reject(new Error("simulated model failure")),
          done: gate.promise,
        });
        return gate.promise;
      }`,
  }));
  await page.goto(`http://127.0.0.1:${process.env.PLAYTEST_PORT ?? 5173}/preview-test.html`);
  await page.evaluate(async () => {
    const {syncCrewModelPreview} = await import("/src/crewModelPreview.ts");
    window.pending = [];
    window.select = unit => syncCrewModelPreview(document.querySelector("main"), unit, !!unit);
  });
  const carl = {id:"npc_street", name:"Corner Carl", portrait:"goon-m-05", weapon:"pistol"};
  const thug = {id:"player", name:"Thug", portrait:"goon-m-03", weapon:"tommy"};
  const quentin = {id:"npc_street4", name:"Quiet Quentin", portrait:"goon-m-02", weapon:"pipe"};
  const panel = page.locator(".crew-model-preview");
  const sync = unit => page.evaluate(u => window.select(u), unit);
  const start = async unit => {
    await sync(unit);
    const request = await page.waitForFunction(() => window.pending.shift());
    return {
      succeed: () => request.evaluate(load => { load.succeed(); return load.done.then(() => {}); }),
      fail: () => request.evaluate(load => { load.fail(); return load.done.catch(() => {}); }),
    };
  };
  const ready = async unit => {
    await page.locator(`[data-look="${unit.portrait}"][data-weapon="${unit.weapon}"] canvas`).waitFor();
    assert.equal(await panel.locator("strong").textContent(), unit.name);
    assert.equal(await panel.locator("[role=status]").count(), 0);
    assert.ok(await panel.getByText("Walk").isEnabled());
  };
  const hidden = async unit => {
    assert.equal(await panel.locator("strong").textContent(), unit.name);
    assert.ok(await panel.locator("canvas").isHidden());
    assert.ok(await panel.locator("[role=status]").isVisible());
    assert.equal(await panel.getAttribute("data-look"), null);
    assert.equal(await panel.getAttribute("data-weapon"), null);
    assert.ok(await panel.getByText("Walk").isDisabled());
  };

  await (await start(carl)).succeed();
  await ready(carl);
  const slowThug = await start(thug);
  await hidden(thug);
  await (await start(quentin)).succeed();
  await ready(quentin);
  await slowThug.succeed();
  await ready(quentin);
  await (await start(thug)).fail();
  await hidden(thug);
  assert.match(await panel.locator(".crew-model-preview__fallback").getAttribute("style"), /goon-m-03\.webp/);
  const retry = await start(carl);
  await hidden(carl);
  assert.equal(await panel.locator(".crew-model-preview__fallback").count(), 0);
  await retry.succeed();
  await ready(carl);
  await sync(null);

  // A late first-load failure must not tear down a newer, working renderer.
  const first = await start(carl);
  await (await start(thug)).succeed();
  await ready(thug);
  await first.fail();
  await ready(thug);

  // A -> B -> A with a gear update while the second A is still loading.
  const oldCarl = await start(carl);
  const stale = await start(quentin);
  const newCarl = await start(carl);
  const armed = {...carl, weapon:"shotgun"};
  await sync(armed);
  await oldCarl.succeed();
  await stale.fail();
  await hidden(armed);
  await newCarl.succeed();
  await ready(armed);
  const closing = await start(quentin);
  await sync(null);
  await closing.succeed();
  assert.equal(await panel.count(), 0);

  // A machine without WebGL must also update its fallback on every selection.
  await page.evaluate(() => {
    const context = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(kind, ...args) {
      return kind.startsWith("webgl") ? null : context.call(this, kind, ...args);
    };
  });
  for (const unit of [carl, thug, quentin]) {
    await sync(unit);
    const sprite = panel.locator(".crew-model-preview__fallback");
    await sprite.waitFor();
    assert.ok((await sprite.getAttribute("style")).includes(unit.portrait + ".webp"));
    assert.equal(await panel.locator("canvas").count(), 0);
  }
  await sync(null);
  assert.deepEqual(errors, []);
  console.log("Crew preview switches, failure, recovery and close passed.");
} finally {
  await browser.close();
}
