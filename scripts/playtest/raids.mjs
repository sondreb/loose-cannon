import { installSnapshotReader } from "./snapshots.mjs";
/** Play in an isolated realm using only the keyboard and visible touch controls. */
import { chromium } from "playwright";
import { existsSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";

const edge="C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const mobile=process.argv.includes("--mobile");
const venues=process.argv.slice(2).filter(a=>!a.startsWith("--"));
if(!venues.length) venues.push("neon_crossfire","warehouse_raid","chapel_cleanse","cold_storage","temple_sweat","chop_shop_raid");
mkdirSync("playtest-out",{recursive:true});
const browser=await chromium.launch({executablePath:existsSync(edge)?edge:undefined,
  args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1366,height:850},
  hasTouch:mobile,isMobile:mobile,reducedMotion:process.argv.includes("--reduced")?"reduce":"no-preference"});
page.setDefaultTimeout(18000);
const errors=[];
page.on("pageerror",err=>errors.push(err.message));
page.on("response",r=>{ if(r.status()>=400)errors.push(r.url()); });
const click=sel=>mobile?page.locator(sel).tap():page.locator(sel).click();
const shot=id=>page.screenshot({path:"playtest-out/raid-"+(mobile?"phone-":"")+id+".png"});
try {
  await installSnapshotReader(page);
  await page.addInitScript(()=>{
    localStorage.setItem("lc_onboard_v1","1");
    const send=WebSocket.prototype.send;
    WebSocket.prototype.send=function(data){
      if(typeof data==="string"&&JSON.parse(data).type==="auth") this.addEventListener("message",e=>{
        const m=window.readGameMessage(e);
        if(m.type==="snapshot"){
          window.frame=m.data;
          const f=m.data.mission?.flash;
          if(f?.stunned)window.caught=f.stunned.length;
        }
      });
      return send.call(this,data);
    };
  });
  for(const id of venues) {
    await page.goto(process.env.PLAYTEST_URL??"http://localhost:5173");
    await page.locator("#nameInput").fill("Lenny");
    await page.locator("#realmInput").fill("raid-"+Date.now().toString(36));
    await click("#joinBtn");
    await page.waitForFunction(()=>window.frame?.you.orders);
    if(mobile) await click("#possePanelToggle");
    await click("#openFullEditor");
    await click(".vince-hire");
    await page.locator(".crew-roster-card").nth(2).waitFor();
    for(const value of [false,true]){
      await click("#crewAutoUpgrade");
      await page.waitForFunction(v=>window.frame.you.autoUpgrade===v,value);
    }
    // The play-test boss has the whole arsenal. Check the weapon auto-upgrade actually equipped.
    const weapon=await page.evaluate(()=>window.frame.units.find(u=>u.isPlayerLeader && u.posseId===window.frame.you.posseId).weapon);
    await page.locator('.crew-model-preview[data-weapon="'+weapon+'"]').waitFor();
    await click("#crewEditorClose");
    if(mobile&&await page.locator("#possePanel:not(.collapsed)").count())await click("#possePanelToggle");

    await click("#callRita");
    await click('[data-mission-id="'+id+'"]');
    const button=page.locator('[data-order="flash"]:enabled');
    await button.waitFor();
    if(id==="neon_crossfire"){
      await page.waitForFunction(()=>performance.getEntriesByType("resource").some(e=>e.name.endsWith("/neon-crossfire.webp")&&e.responseEnd));
      if(!mobile) {
        await click("#crossCrew");
        await page.locator("#openFullEditor").waitFor();
        await click("#crossCrew");
        await page.keyboard.down("h");
        await button.waitFor({state:"hidden"});
        await shot(id+"-clean");
        await page.keyboard.up("h");
        await button.waitFor();
      }
    }
    await shot(id);
    if(mobile) await button.tap();
    else await page.keyboard.press("g");
    await page.waitForFunction(()=>window.frame.mission?.flash?.stunned);
    await shot(id+"-burst");
    if(id!=="warehouse_raid" && await page.locator('#crewOrders [data-trade="gunner"]:enabled:visible').count()) {
      if(mobile) await click('#crewOrders [data-trade="gunner"]');
      else await page.keyboard.press("q");
    }
    await page.waitForFunction(()=>window.frame.mission?.phase==="extract",null,{timeout:35000});
    const info=await page.evaluate(()=>({n:window.caught,won:!!window.frame.mission.flash?.earned}));
    assert.ok(Number.isInteger(info.n));
    if(info.won) assert.ok(info.n>=2);
    await shot(id+"-exit");
    if(mobile && id==="warehouse_raid"){
      // The warehouse sign at 390×844 must stay tappable while loot is still on screen.
      assert.equal(await page.evaluate(()=>document.elementFromPoint(260,403)?.id),"canvas");
      await page.touchscreen.tap(260,403);
    } else await click('[data-order="exit"]');
    await page.waitForFunction(id=>!window.frame.mission&&window.frame.missionDebrief?.missionId===id,id);
    const pay=await page.evaluate(()=>window.frame.missionDebrief);
    assert.equal(pay.flashCash??0,info.won?100:0);
    console.log(id,info,"paid",pay.totalCash);
  }
  assert.deepEqual(errors,[]);
  console.log("RAIDS_OK");
} catch(err){
  await shot("issue").catch(()=>{});
  console.error(errors.slice(0,5),await page.evaluate(()=>window.frame?.mission));
  throw err;
} finally {await browser.close();}
