import { installSnapshotReader } from "./snapshots.mjs";
/** Join a fresh realm, approach a parked cab, tap its roof, drive and dismount. */
import { chromium } from "playwright";
import { TRAFFIC, trafficX } from "@loose-cannon/shared";
import { access, mkdir } from "node:fs/promises";
import assert from "node:assert/strict";

const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const executablePath = await access(edge).then(() => edge, () => undefined);
const browser = await chromium.launch({ executablePath, args:["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
await mkdir("playtest-out", {recursive:true});
try {
  for (const mobile of [false,true]) {
    const tag = mobile ? "mobile" : "desktop";
    const viewport = mobile ? {width:390,height:844} : {width:1366,height:850};
    const page = await browser.newPage({viewport, hasTouch:mobile, isMobile:mobile});
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    const shot = name => page.screenshot({path:`playtest-out/ride-${tag}-${name}.png`});
    try {
      await installSnapshotReader(page);
      await page.addInitScript(() => {
        localStorage.setItem("lc_onboard_v1","1");
        localStorage.setItem("lc_audio_v1", JSON.stringify({music:false,sfx:false,voice:false}));
        const send = WebSocket.prototype.send;
        WebSocket.prototype.send = function (data) {
          if (typeof data === "string" && data.includes('"auth"')) {
            window.walk = (x,y) => this.send(JSON.stringify({type:"intent.move",x,y}));
            this.addEventListener("message", e => {
              const msg = window.readGameMessage(e);
              if (msg.type !== "snapshot") return;
              const s = msg.data;
              window.driver = s.units.find(u => u.posseId === s.you.posseId && u.isPlayerLeader);
              window.props = s.props;
              window.realmTick = s.tick;
            });
          }
          return send.call(this,data);
        };
      });
      await page.goto(process.env.PLAYTEST_URL ?? "http://localhost:5173");
      await page.locator("#nameInput").fill("Taxi Test");
      await page.locator("#realmInput").fill("rides-"+Date.now().toString(36));
      await page.locator("#joinBtn").click();
      await page.waitForFunction(() => !!window.driver);
      await page.evaluate(() => window.walk(38,23));
      await page.waitForFunction(() => Math.hypot(window.driver.x-38,window.driver.y-23)<.31,null,{timeout:12000});
      await page.waitForTimeout(900);
      const x=viewport.width/2+96, y=viewport.height/2-62;
      if (mobile) await page.touchscreen.tap(x,y);
      else await page.mouse.click(x,y);
      await page.locator("#parkRide").waitFor({state:"visible",timeout:8000});
      assert.equal(await page.evaluate(() => window.driver.ride.id), "taxi1");
      await page.evaluate(() => window.walk(36,24));
      await page.waitForFunction(() => window.props.find(p => p.id==="cone0").readyIn>0,null,{timeout:6000});
      await page.waitForTimeout(600);
      await shot("car");
      if (mobile) await page.locator("#parkRide").tap();
      else await page.keyboard.press("e");
      await page.waitForFunction(() => !window.driver.ride,null,{timeout:5000});
      await page.locator("#parkRide").waitFor({state:"hidden",timeout:4000});
      if (!mobile) {
        const lane = TRAFFIC[0];
        await page.evaluate(y => window.walk(50,y),lane.y);
        await page.waitForFunction(y => Math.hypot(window.driver.x-50,window.driver.y-y)<.2,lane.y,{timeout:10000});
        await page.waitForTimeout(800);
        const deadline = Date.now()+26000;
        while (Date.now()<deadline) {
          const tick = await page.evaluate(() => window.realmTick);
          const gap = trafficX(lane,tick)-50;
          if (gap>=-1.4 && gap<.2) {
            await page.mouse.click(viewport.width/2+32*(gap+.4),viewport.height/2-14+16*(gap+.4));
            break;
          }
          await page.waitForTimeout(35);
        }
        await page.waitForFunction(id => window.driver.ride?.id === id,lane.id,{timeout:4000});
        await shot("passing");
        console.log("desktop PASS intercept a moving cab");
      }
      assert.deepEqual(errors,[]);
      console.log(tag,"PASS taxi pickup, cone impact and parking");
    } catch (error) {
      await shot("fail");
      console.error(tag, errors.slice(0,3), await page.evaluate(() => window.driver));
      throw error;
    } finally { await page.close(); }
  }
} finally { await browser.close(); }
