import { installSnapshotReader } from "./snapshots.mjs";
// Run with PLAYTEST_URL, optional VENUE (e.g. lucky_7) and --mobile.
// Read server snapshots to wait for movement. Every command uses the visible UI.
import { chromium } from "playwright";
import { existsSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";

const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
mkdirSync("playtest-out", {recursive:true});
const browser = await chromium.launch({
  executablePath: existsSync(edge) ? edge : undefined,
  args: ["--use-angle=swiftshader","--enable-unsafe-swiftshader"]
});
const mobile = process.argv.includes("--mobile");
const page = await browser.newPage({
  viewport: mobile ? { width:390,height:844 } : { width:1280,height:800 },
  hasTouch: mobile, isMobile: mobile
});
const errors = [];
page.on("pageerror", e => { console.error(e.message); errors.push(e.message); });
page.on("response", r => { if (r.status()>=400) errors.push(r.url()); });
const shot = name => page.screenshot({path:"playtest-out/"+(mobile?"phone-":"desktop-")+name+".png"});
try {
  await installSnapshotReader(page);
  await page.addInitScript(() => {
    localStorage.setItem("lc_onboard_v1","1");
    localStorage.setItem("lc_audio_v1",JSON.stringify({sfx:false,voice:false,music:true}));
    const play=HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play=function(){
      if(this.src.endsWith("/music/daydream.mp3")) window.boatMusic=this;
      return play.call(this);
    };
    window.WebSocket = class extends WebSocket {
      constructor(...args) {
        super(...args);
        this.addEventListener("message", e => {
          if (typeof e.data !== "string") return;
          const msg = window.readGameMessage(e);
          if (msg.type === "snapshot") window.frame = msg.data;
        });
      }
    };
  });
  await page.goto(process.env.PLAYTEST_URL ?? "http://localhost:5173",{waitUntil:"networkidle"});
  await page.locator("#nameInput").fill("Lou");
  await page.locator("#realmInput").fill("rooms-"+Date.now().toString(36));
  await page.locator("#joinBtn").click();
  await page.waitForFunction(()=>window.frame?.buildings);
  await page.waitForTimeout(1800);

  const click=sel=>page.locator(sel)[mobile?"tap":"click"]({timeout:6500});
 // Fixed viewports above, in CSS pixels. Guard the door, clerk, clues and exit hit areas.
  const [door,desk,fixture,exit] = mobile
   ? [[211,398],[241,386],[107,361],[107,464]]
   : [[656,376],[851,373],[513,311],[513,570]];
  const tap = ([x,y]) => mobile ? page.touchscreen.tap(x,y) : page.mouse.click(x,y);
  const suite=process.argv.includes("--suite");
  const id=suite?"last_resort":process.env.VENUE??"laundry";
  const b=await page.evaluate(id=>window.frame.buildings.find(b=>b.id===id),id);
  await click("#minimap");await click('[data-stop="'+id+'"]');await click("#cityMapGo");
  await page.waitForFunction(b=>window.frame.units.some(u=>u.isPlayerLeader&&u.posseId===window.frame.you.posseId&&Math.hypot(u.x-b.doorX-.5,u.y-b.doorY-.5)<1.8),b,{timeout:65000});
  await page.waitForTimeout(850);
  await shot(id+"-front");
  await tap(id==="daydream" ? (mobile?[158,410]:[603,388]) : door);
  await page.waitForFunction(id=>window.frame.you.insideBuildingId===id,id,{timeout:8000});
  await page.waitForTimeout(850);
  await shot(id+"-room");
  if(suite){
    const cash=await page.evaluate(()=>window.frame.you.cash);
    await tap(mobile?[234,435]:[834,497]);
    await click('[data-choice="about"]');
    await shot("marlowe");
    await click('[data-choice="hire"]');
    await page.locator("#suiteScene").waitFor({timeout:7000});
    await page.waitForFunction(()=>window.frame.you.insideBuildingId?.startsWith("suite_"));
    assert.equal(await page.evaluate(()=>window.frame.you.cash),cash-150);
    await page.waitForTimeout(1850);
    await shot("suite");
    if(!mobile){
      await page.waitForTimeout(2250);
      await shot("suite-privacy");
      await page.waitForTimeout(4900);
      await shot("suite-morning");
    }
    await click("#dlgClose");
    await page.waitForFunction(()=>window.frame.you.insideBuildingId==="last_resort");
    await page.locator("#suiteScene").waitFor({state:"detached"});
  }
  if(id==="daydream"){
    await page.waitForFunction(()=>window.boatMusic?.currentTime>0.5 && !window.boatMusic.paused,null,{timeout:7000});
    await tap(mobile?[234,360]:[834,308]);
    await click('[data-choice="deck_story"]');
    await page.waitForFunction(()=>window.frame.dialogue?.text.includes("customs agent"));
    assert.equal(await page.locator("#dlgProfileVenue").textContent(),"Daydream Yacht");
    await shot(id+"-captain");
  }else{
    await tap(desk);
    await click('[data-choice="receipt"]');
    await page.waitForFunction(()=>window.frame.dialogue?.text.includes("left wall"));
    await shot(id+"-receipt");
    if(id!=="rex_lobby") {
     await click('[data-choice="service"]');
     await page.waitForFunction(()=>!window.frame.dialogue?.text.includes("left wall"));
     await shot(id+"-service");
    }
    await click('#dlgClose');
    await page.locator("#dlgClose").waitFor({state:"hidden"});
    await tap(fixture);
    const answers={rex_lobby:2,royal_palms:1,last_resort:0,laundry:1,lucky_7:2};
    await click('[data-choice="search_'+answers[id]+'"]');
    await page.waitForFunction(()=>window.frame.dialogue?.text.includes("Still missing"),null,{timeout:6000});
    await shot(id+"-evidence");
  }
  await click("#dlgClose");
  await page.locator("#dlgClose").waitFor({state:"hidden"});
  await tap(exit);
  await page.waitForFunction(()=>!window.frame.you.insideBuildingId,undefined,{timeout:9000});
  if(id==="daydream")await page.waitForFunction(()=>window.boatMusic.paused,null,{timeout:7000});
  assert.deepEqual(errors,[]);
  console.log("VENUE_OK",id);
} catch (error) {
  await shot("venue-error");
  throw error;
} finally {
  await browser.close();
}
