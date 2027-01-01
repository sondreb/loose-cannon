import { installSnapshotReader } from "./snapshots.mjs";
import {chromium} from "playwright";
import {existsSync,mkdirSync} from "node:fs";
import assert from "node:assert/strict";
mkdirSync("playtest-out",{recursive:true});
const edge="C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const browser=await chromium.launch({executablePath:existsSync(edge)?edge:undefined,args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
try{
for (const mobile of [false,true]){
 const tag=mobile?"mobile":"desktop";
 const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1366,height:850},hasTouch:mobile,isMobile:mobile});
 const errors=[];
 page.on("pageerror",e=>errors.push(e.message));
 page.on("console",m=>{if(m.type()==="error")errors.push(m.text().slice(0,350))});
 const shot=async name=>{await page.waitForTimeout(350);await page.screenshot({path:"playtest-out/style-"+tag+"-"+name+".png"})};
 const click=sel=>mobile?page.locator(sel).tap({timeout:6500}):page.locator(sel).click({timeout:6500});
 page.setDefaultTimeout(30000);
 await installSnapshotReader(page);
 await page.addInitScript(()=>{
 window.Worker=class extends Worker {
  constructor(...args){
    super(...args);
    this.addEventListener("message",e=>{
      if(e.data?.error) {
        window.atlasError=String(e.data.error);
        console.error(e.data.error);
      }
      const bitmap=e.data?.bitmap;
      if(!bitmap || bitmap.width!==2016 || bitmap.height!==1792) return;
      const w=bitmap.width/12, h=bitmap.height/8;
      const c=document.createElement("canvas");
      c.width=bitmap.width;c.height=bitmap.height;
      const ctx=c.getContext("2d");ctx.drawImage(bitmap,0,0);
      const pixels=ctx.getImageData(0,0,c.width,c.height).data;
      window.framesReady=Array.from({length:96},(_,i)=>{
        let count=0;
        for(let y=0;y<h;y++)for(let x=0;x<w;x++){
          const p=4*((Math.floor(i/12)*h+y)*bitmap.width+(i%12)*w+x);
          if(pixels[p+3]>100)count++;
        }
        return count;
      });
    });
  }
 };

 localStorage.setItem("lc_onboard_v1","1");
 const send=WebSocket.prototype.send;
 WebSocket.prototype.send=function(data){
  if(typeof data==="string" && data.includes('"auth"'))this.addEventListener("message",e=>{
    const m=window.readGameMessage(e); if(m.type==="snapshot")window.frame=m.data;
  });
  return send.call(this,data);
 };
 });
 // Software WebGL may queue the worker's 96 poses behind the street and
 // preview renders. Fail immediately on an explicit worker failure.
 const waitForAtlas=async()=>{
   await page.waitForFunction(()=>window.framesReady || window.atlasError,null,{timeout:60000});
   const error=await page.evaluate(()=>window.atlasError);
   assert.equal(error,undefined,error);
 };
 await page.goto(process.env.PLAYTEST_URL??"http://localhost:5173");
 await page.locator("#nameInput").fill("Dusty");
 await page.locator("#realmInput").fill("style-"+Date.now().toString(36));
 await click("#joinBtn");
 await page.waitForFunction(()=>window.frame?.you);
 await page.waitForTimeout(1200);
 if(mobile)await click("#possePanelToggle");
 await shot("street");
 await click("#openFullEditor");
 await page.locator(".crew-model-preview[data-weapon]").waitFor();
 await shot("crew");

 await click(".crew-sections [data-section=kit]");
 await page.waitForFunction(()=>[...document.querySelectorAll("#crewArmorBar img")].filter(i=>i.complete&&i.naturalWidth).length===4);
 await shot("kit");
 await click(".crew-sections [data-section=style]");
 await page.locator("#bossStyle .pick-face button").first().waitFor();
 assert.equal(await page.locator(".pick-face button").count(),16);
 await page.evaluate(()=>{window.firstCanvas=document.querySelector(".crew-model-preview canvas")});
 await click("#randomStyle");
 await click("#undoStyle");
 assert.equal(await page.locator("#saveStyle").isDisabled(),true);
 const look={face:"goon-f-06",outfit:"goon-m-01",build:"Power",coat:"Jade",pants:"Scarlet"};
 for(const [field,value] of Object.entries(look))await click('[data-field="'+field+'"][data-value="'+value+'"]');
 await page.waitForFunction(look=>document.querySelector(".crew-model-preview")?.dataset.style===JSON.stringify(look),look);
 assert.ok(await page.evaluate(()=>window.firstCanvas===document.querySelector(".crew-model-preview canvas")));
 await shot("outfit");
 await page.locator(".pick-face").scrollIntoViewIfNeeded();
 await shot("faces");
 const controls=page.locator(".crew-model-preview__controls button");
 const sizes=await controls.evaluateAll(buttons=>buttons.map(b=>[b.clientWidth+2,b.clientHeight+2]));
 assert.equal(sizes.length,6);
 assert.ok(sizes.every(([w,h])=>w>=(mobile?44:30) && h>=(mobile?44:34)),JSON.stringify(sizes));
 await click('.crew-model-preview [aria-label="Show face"]');
 await page.waitForTimeout(850);
 await shot("closeup");
 await click('.crew-model-preview [aria-label="Show full outfit"]');
 await click("#saveStyle");
 await page.waitForFunction(()=>localStorage.getItem("lc_boss_v1:dusty"));
 await waitForAtlas();
 const frames=await page.evaluate(()=>window.framesReady);
 console.log("Street frame coverage",Math.min(...frames),Math.max(...frames));
 assert.ok(Math.min(...frames)>2140 && Math.max(...frames)<18400,"expected visible characters with transparent backgrounds");
 assert.deepEqual(await page.evaluate(()=>window.frame.units.find(u=>u.isPlayerLeader&&u.posseId===window.frame.you.posseId).look),look);
 await click("#crewEditorClose");
 if(mobile)await click("#possePanelToggle");
 else {
  await page.mouse.move(680,420);
  await page.mouse.wheel(0,-940);
  await page.waitForTimeout(800);
 }
 await shot("custom");
 await click(mobile?"#mobSettings":"#settingsBtnDesktop");
 await page.locator("#glassLevel").press("End");
 assert.equal(await page.locator("#glassPercent").innerText(),"65%");
 await shot("settings");
 await click("#solidPanels");
 assert.equal(await page.locator(".settings-card").evaluate(el=>getComputedStyle(el).backdropFilter),"none");
 await click("#settingsClose");
 if(mobile) {
  const boxes=await Promise.all(["#callRita","#cashRep","#minimap"].map(sel=>page.locator(sel).boundingBox()));
  assert.ok(boxes.every(b=>b&&b.x>=0&&b.x+b.width<=390),JSON.stringify(boxes));
  assert.ok(boxes.slice(1).every((b,i)=>b.x>=boxes[i].x+boxes[i].width),JSON.stringify(boxes));
 }
 await page.reload();
 await page.waitForSelector("html.solid-panels");
 assert.equal(await page.locator("#glassLevel").inputValue(),"65");
 assert.ok(await page.locator("#glassLevel").isDisabled());
 assert.equal(await page.locator("#nameInput").inputValue(),"Dusty");
 await page.locator("#realmInput").fill("fresh-"+Date.now().toString(36));
 await click("#joinBtn");
 await page.waitForFunction(()=>window.frame?.units.some(u=>u.isPlayerLeader && u.posseId===window.frame.you.posseId && u.look?.coat==="Jade"),null,{timeout:30000});
 await waitForAtlas();
 if(mobile)await click("#possePanelToggle");
 await click("#posseList .posse-card:first-child [data-profile-unit]");
 await shot("dossier");
 assert.match(await page.locator(".profile-outfit").innerText(),/Power.*Shearling.*Jade.*Scarlet/);
 await click("#profileStyle");
 await page.locator('#crewEditorModal[data-section="style"] .crew-model-preview[data-weapon]').waitFor();
 await click("#crewEditorClose");
 await click("#posseList .posse-card:nth-child(2) [data-profile-unit]");
 assert.ok(await page.locator("#profileStyle").isHidden());
 await click("#goonProfileLoadout");
 await page.locator('#crewEditorModal[data-section="kit"] #crewWeaponBar').waitFor();
 assert.deepEqual(errors,[]);
 await page.close();
 console.log(tag,"PASS");
}
}finally{await browser.close()}
