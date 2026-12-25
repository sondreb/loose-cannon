import { installSnapshotReader } from "./snapshots.mjs";
/** Live client journey. No position edits or reward/clock cheats. */
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { existsSync, mkdirSync } from "node:fs";

const mobile = process.argv.includes("--mobile");
const pier = process.argv.includes("--pier");
const out = "playtest-out/";
mkdirSync(out, { recursive: true });
const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const browser = await chromium.launch({
  executablePath: existsSync(edge) ? edge : undefined,
  args: ["--use-angle=swiftshader","--enable-unsafe-swiftshader"]
});
const page = await browser.newPage({
  viewport: mobile ? { width:390,height:844 } : { width:1440,height:900 },
  hasTouch: mobile, isMobile: mobile
});
const errors = [];
page.on("pageerror", e => { console.error(e.message); errors.push(e.message); });
page.on("response", r => { if (r.status()>=400) errors.push(r.url()); });
const shot = async name => {
  await page.waitForTimeout(550);
  await page.screenshot({path:out+(mobile?"handset-":"east-")+name+".png"});
  console.log(name);
};
const click = async (selector) => page.locator(selector).first()[mobile ? "tap" : "click"]({timeout:10000});
const stage = async value => page.waitForFunction(stage => window.frame?.you.wire === stage, value);
const talk = async id => page.waitForFunction(id => window.frame?.dialogue?.npcId === id,id,{ timeout:35000 });
try {
  await installSnapshotReader(page);
  await page.addInitScript(() => {
    localStorage.setItem("lc_onboard_v1","1");
    localStorage.setItem("lc_audio_v1",JSON.stringify({sfx:false,voice:false,music:false}));
    const send = WebSocket.prototype.send;
    WebSocket.prototype.send = function (data) {
      if (typeof data === "string" && data.includes('"type":"auth"')) {
        this.addEventListener("message", e=>{
          const msg = window.readGameMessage(e);
          if (msg.type === "snapshot") window.frame = msg.data;
        });
      }
      return send.call(this,data);
    };
  });
  await page.goto(process.env.PLAYTEST_URL ?? "http://localhost:5173",{waitUntil:"networkidle"});
  await page.locator("#nameInput").fill("Max");
  await page.locator("#realmInput").fill("calls-"+Date.now().toString(36));
  await click("#joinBtn");
  await stage("ringing");
  await page.waitForTimeout(1800);
  await shot("downtown");
  await click("#minimap");
  await click('[data-stop="wire_start"]');
  await shot("map");
  if (mobile) {
    // Tap the actual payphone on the initial 1x isometric projection.
    await click("#districtMapClose");
    const phone = await page.evaluate(()=>{
      const s=window.frame,b=s.units.find(u=>u.posseId===s.you.posseId && u.isPlayerLeader);
      const p=s.props.find(p=>p.id==="wire_start");
      return {x:innerWidth/2+32*(p.x-b.x-p.y+b.y), y:innerHeight/2+16*(p.x-b.x+p.y-b.y)-30};
    });
    await page.touchscreen.tap(phone.x,phone.y);
  } else {
    await click("#cityMapGo");
    await page.waitForFunction(()=>{
      const s=window.frame,b=s.units.find(u=>u.posseId===s.you.posseId && u.isPlayerLeader);
      return Math.hypot(b.x-38,b.y-27)<.9;
    });
    await page.keyboard.press("e");
  }
  await talk("wire_start");
  await shot("call");
  await click("#dlgChoices button");
  await stage("motel");
  await click("#minimap");
  await click('[data-stop="wire_motel"]');
  await shot("route");
  assert.equal(await page.locator("#notifyToasts").isVisible(),false,"notifications must not obscure the route");
  await click("#districtMapClose");
  await click('[data-wire="wire_motel"]');
  await page.waitForTimeout(4200);
  await shot("en-route");
  await talk("wire_motel");
  await click("#dlgChoices button");
  await stage("drop");
  await page.waitForTimeout(1300);
  await shot("motel");
  assert.ok(await page.locator("#tutorialHud").evaluate(el=>el.scrollHeight<=el.clientHeight+1),"all delivery options fit");
  const separation = await page.evaluate(()=>{
    const s=window.frame, crew=s.units.filter(u=>u.posseId===s.you.posseId);
    const boss=crew.find(u=>u.isPlayerLeader);
    return Math.max(...crew.map(u=>Math.hypot(u.x-boss.x,u.y-boss.y)));
  });
  assert.ok(separation < 4, `Guard left ${separation} tiles behind`);
  const before = await page.evaluate(()=>window.frame.you.cash);
  await click(pier ? '[data-wire="wire_pier"]' : '[data-wire="wire_mail"]');
  await talk(pier ? "wire_pier" : "wire_mail");
  await click("#dlgChoices button");
  await stage(pier ? "pier" : "mail");
  assert.equal(await page.evaluate(()=>window.frame.you.cash),before+(pier?900:350));
  await shot(pier ? "pier" : "payday");
  assert.deepEqual(errors,[]);
  console.log("EASTSIDE_OK");
} catch (error) {
  await shot("failure");
  console.error(await page.evaluate(()=>({you:window.frame?.you, dialogue:window.frame?.dialogue, pos:window.frame?.units.filter(u=>u.isPlayerLeader).map(({x,y})=>({x,y}))})));
  throw error;
} finally {
  await browser.close();
}
