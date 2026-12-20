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
  viewport: mobile ? { width:390,height:844 } : { width:1440,height:900 },
  hasTouch: mobile, isMobile: mobile
});
const errors = [];
page.on("pageerror", e => { console.error(e.message); errors.push(e.message); });
page.on("response", r => { if (r.status()>=400) errors.push(r.url()); });
const shot = name => page.screenshot({path:"playtest-out/"+(mobile?"phone-":"desktop-")+name+".png"});
try {
  // Expose the live Pixi transform only in the test browser.
  await page.addInitScript(() => {
    localStorage.setItem("lc_onboard_v1","1");
    localStorage.setItem("lc_audio_v1",JSON.stringify({sfx:false,voice:false,music:false}));
  });
  await page.route("**/src/worldView.ts*", async route => {
    const response = await route.fetch();
    const body = await response.text();
    await route.fulfill({response, body: body + `
      const apply = WorldView.prototype.applySnapshot;
      WorldView.prototype.applySnapshot = function(s) {
        window.gameView = this;
        window.frame = s;
        return apply.call(this,s);
      };
    `});
  });
  await page.goto(process.env.PLAYTEST_URL ?? "http://localhost:5173",{waitUntil:"networkidle"});
  await page.locator("#nameInput").fill("Lou");
  await page.locator("#realmInput").fill("rex-"+Date.now().toString(36));
  await page.locator("#joinBtn").click();
  await page.waitForFunction(()=>window.gameView?.getSnapshot());
  await page.waitForTimeout(1800);
  await shot("opening");
  const report = await page.evaluate(async () => {
    const view = window.gameView, canvas=document.querySelector("#canvas");
    const {x,y}=view.screenToWorld(innerWidth/2,innerHeight/2);
    let drift=0, redraws=0;
    const draw = view.drawMapViewport;
    view.drawMapViewport = function(s){redraws++;return draw.call(this,s)};
    const wheel = (deltaY,deltaMode=0)=>canvas.dispatchEvent(new WheelEvent("wheel",{deltaY,deltaMode,cancelable:true}));
    const sleep = ms=>new Promise(r=>setTimeout(r,ms));
    const samples=[];
    const sample=()=>{
      const p=view.screenToWorld(innerWidth/2,innerHeight/2);
      drift=Math.max(drift,Math.hypot(p.x-x,p.y-y));
      samples.push(view.getZoom());
    };
    view.app.ticker.add(sample);
    wheel(-1);
    await sleep(420);
    const tiny=view.getZoom();
    for(let i=0;i<10;i++) wheel(-100);
    await sleep(720);
    const close=view.getZoom();
    for(let i=0;i<18;i++) wheel(100);
    await sleep(720);
    const wide=view.getZoom();
    view.app.ticker.remove(sample);
    return {tiny,close,wide,drift,redraws,frames:samples.length};
  });
  console.log(report);
  assert.ok(report.tiny > 1 && report.tiny < 1.003);
  assert.ok(report.close > 1.98 && report.wide < .66);
  assert.ok(report.drift < 1e-6, "camera must keep the crew centered throughout the zoom");
  assert.equal(report.redraws,0,"zoom must not rebuild the terrain");
  await shot("zoom-wide");
  await page.keyboard.press("Home");
  await page.waitForFunction(()=>window.gameView.getZoom() === 1);
  if (mobile) {
    const cdp = await page.context().newCDPSession(page);
    const pinch = (type,d)=>cdp.send("Input.dispatchTouchEvent",{type,touchPoints:d?
      [{x:195-d,y:420,id:1},{x:195+d,y:420,id:2}]:[]});
    await pinch("touchStart",60);
    await pinch("touchMove",90);
    await pinch("touchEnd");
    await page.waitForFunction(()=>Math.abs(window.gameView.getZoom()-1.5)<.02);
  } else {
    await page.keyboard.press("=");
    await page.waitForFunction(()=>window.gameView.getZoom()>1.1);
  }
  const original = await page.evaluate(()=>({cash:window.frame.you.cash,zoom:window.gameView.zoomTarget}));
  const click = id => page.locator(id)[mobile?"tap":"click"]({timeout:8000});
  const ready = wave=>page.waitForFunction(w=>window.frame.shootout?.wave===w && window.frame.shootout.phase==="ready",wave);
  const shoot = async ()=>{
    const point = await page.evaluate(()=>{
      const v = window.gameView;
      const rival = window.frame.units.find(u=>u.posseId!==window.frame.you.posseId && u.alive && !u.incapacitated);
      return { x:v.root.x+(rival.x-rival.y)*32*v.getZoom(), y:v.root.y+((rival.x+rival.y)*16-19)*v.getZoom() };
    });
    if (mobile) await page.touchscreen.tap(point.x,point.y);
    else await page.mouse.click(point.x,point.y);
    await page.waitForFunction(()=>window.frame.shootout?.phase==="choice",undefined,{timeout:12000});
  };
  if (mobile) await click("#rexLaunch");
  else {
    // Aim at the center of the lit REX marquee on the opening block.
    const marquee = await page.evaluate(()=>{
      const v = window.gameView;
      return { x:v.root.x+16*v.getZoom(), y:v.root.y+(56.5*16-60)*v.getZoom() };
    });
    await page.mouse.click(marquee.x,marquee.y);
    await page.locator("#rexDialog").waitFor({state:"visible",timeout:3000});
  }
  await shot("ticket");
  await click("#rexGo");
  await ready(1);
  await page.waitForTimeout(800);
  await shot("cinema");
  await shoot();
  await shot("intermission");
  await click("#rexBack");
  await page.waitForFunction(()=>window.frame.shootout===null);
  assert.equal(await page.evaluate(()=>window.frame.you.cash),original.cash+100);
  await page.waitForFunction(z=>Math.abs(window.gameView.getZoom()-z)<.001,original.zoom);
  await shot("take");
  await click("#rexLaunch");
  await click("#rexGo");
  await ready(1);
  await shoot();
  await click("#rexGo");
  await ready(2);
  await page.waitForTimeout(800);
  await shot("brothers");
  await click("#rexStrip button");
  await click("#rexGo");
  await page.waitForFunction(()=>window.frame.shootout===null);
  assert.equal(await page.evaluate(()=>window.frame.you.cash),original.cash+100);
  assert.deepEqual(errors,[]);
  console.log("REX_OK");
} catch(error) {
  await shot("rex-failure");
  console.error(await page.evaluate(()=>({state:window.frame?.shootout, scene:window.frame?.you.insideBuildingId, zoom:window.gameView?.getZoom()})));
  throw error;
} finally { await browser.close(); }
