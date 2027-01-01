import { installSnapshotReader } from "../playtest/snapshots.mjs";
/** Verify portrait -> street sheet -> 3D preview in a fresh realm. Works on Azure and Vite. */
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { existsSync, mkdirSync } from "node:fs";
const edge="C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url=process.env.PLAYTEST_URL || "http://localhost:5173";
const local=new URL(url).port==="5173" || process.argv.includes("--vite");
const browser=await chromium.launch({executablePath:existsSync(edge)?edge:undefined,args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
const page=await browser.newPage({viewport:{width:1366,height:900}});
const issues=[], sheets=new Set(), models=new Set();
page.on("pageerror",err=>issues.push(err.message));
page.on("console",m=>{ if(m.text().includes("Unable to load character")) issues.push(m.text()); });
page.on("response",r=>{
  const path=new URL(r.url()).pathname;
  if(r.status()>=400) issues.push(path);
  if(path.endsWith(".webp")&&path.includes("sprites/models"))sheets.add(path.split("/").pop().slice(0,-5));
  if(path.endsWith(".glb"))models.add(path.split("/").pop().slice(0,-4));
});
mkdirSync("playtest-out",{recursive:true});
const shot = name => page.screenshot({path:"playtest-out/cast-"+name+".png"});
try {
  await installSnapshotReader(page);
  await page.addInitScript(()=>{
    localStorage.setItem("lc_onboard_v1","1");
    const send=WebSocket.prototype.send;
    WebSocket.prototype.send=function(payload){
      if(typeof payload==="string"&&JSON.parse(payload).type==="auth"){
        this.addEventListener("message",e=>{const m=window.readGameMessage(e);if(m.type==="snapshot")window.frame=m.data;});
      }
      return send.call(this,payload);
    };
  });
  if(local)await page.route("**/src/worldView.ts*",async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:await response.text()+`
      const apply=WorldView.prototype.applySnapshot;
      window.actorTexture=modelUnitTexture;
      WorldView.prototype.applySnapshot=function(s){
        window.testView=this;return apply.call(this,s);
      };
    `});
  });
  await page.goto(url);
  await page.locator("#nameInput").fill("Model QA");
  await page.locator("#realmInput").fill("art-"+Date.now().toString(36));
  await page.locator("#joinBtn").click();
  await page.waitForFunction(()=>window.frame?.units.some(u=>u.isPlayerLeader&&u.portrait));
  await page.waitForTimeout(1200);
  await shot("street");
  assert.equal(models.size,0);
  await page.keyboard.press("c");
  await page.waitForSelector('.crew-model-preview[data-look][data-weapon] [aria-label="Play idle animation"]:enabled');
  await shot("editor");
  await page.locator('.crew-sections [data-section="kit"]').click();
  await page.locator('#crewWeaponBar [data-item-id="tommy"]').click();
  await page.waitForSelector('.crew-model-preview[data-weapon="tommy"]');
  await shot("armed");
  await page.locator('.crew-sections [data-section="crew"]').click();
  await page.locator(".vince-hire").click();
  await page.locator(".crew-roster-card").nth(2).waitFor();
  const cast=await page.evaluate(()=>window.frame.units.filter(u=>u.posseId===window.frame.you.posseId).map(u=>u.portrait));
  assert.equal(new Set(cast).size,3);
  for(let i=0;i<3;i++) {
    const card=page.locator(".crew-roster-card").nth(i);
    const id=(await card.locator("img").getAttribute("src")).split("?")[0].split("/").pop().slice(0,-4);
    assert.ok(cast.includes(id));
    await card.click();
    await page.waitForSelector('[data-look="'+id+'"][data-weapon] [aria-label="Play idle animation"]:enabled');
    assert.ok(models.has(id));
    assert.ok((await page.locator("#crewEditorProfile img").getAttribute("src")).split("?")[0].endsWith("/"+id+".jpg"));
  }
  await shot("crew");
  await page.locator("#crewEditorClose").click();
  await page.keyboard.press("=");
  await page.keyboard.press("=");
  await page.keyboard.press("=");
  await page.waitForTimeout(1100);
  await shot("street-close");
  console.log({cast,sheets:[...sheets],models:[...models],issues});
  assert.deepEqual(issues,[]);
  for (const id of cast) assert.ok(sheets.has(id),id+" sheet");
  if(local){
    const matches=await page.evaluate(()=>{
      return window.frame.units.filter(u=>u.posseId===window.frame.you.posseId).map(u=>{
        const sprite=window.testView.unitSprites.get(u.id),source=window.actorTexture(u.portrait,0)?.source;
        const gun=window.testView.weaponSprites.get(u.id),weaponSource=window.actorTexture("weapon-"+u.weapon,0)?.source;
        return !!source&&sprite?.visible&&sprite.texture.source===source&&
          sprite.texture.width===168 && sprite.texture.height===224 &&
          !!weaponSource&&gun?.visible&&gun.texture.source===weaponSource&&
          Math.abs(sprite.width-gun.width)<.01 && Math.abs(sprite.height-gun.height)<.01 &&
          gun.x===sprite.x && gun.y===sprite.y && gun.anchor.y===sprite.anchor.y;
      });
    });
    assert.deepEqual(matches,[true,true,true]);
  }
  console.log("CAST_MATCH_OK");
} catch (err) {
  console.error(issues);
  await shot("error"); throw err;
} finally { await browser.close(); }
