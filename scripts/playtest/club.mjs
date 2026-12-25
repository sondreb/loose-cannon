import { installSnapshotReader } from "./snapshots.mjs";
/** End-to-end club checks against a local client or a deployed release. */
import { chromium } from "playwright";
import { existsSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";
import { CLUB_STATIONS, TWISTER } from "@loose-cannon/shared";

const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const browser = await chromium.launch({
  executablePath:existsSync(edge) ? edge : undefined,
  args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"],
});
mkdirSync("playtest-out",{recursive:true});

try {
  for (const mobile of [false,true]) {
    const label=mobile ? "mobile" : "desktop";
    const viewport=mobile ? {width:390,height:844} : {width:1440,height:900};
    const page=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile});
    const errors=[];
    page.on("pageerror",error=>errors.push(error.message));
    page.on("response",r=>{ if (r.status()>=400) errors.push(r.url()); });
    const shot = id=>page.screenshot({path:"playtest-out/show-"+label+"-"+id+".png"});
    const tap = (x,y)=>mobile ? page.touchscreen.tap(x,y) : page.mouse.click(x,y);
    const choice = id=>page.locator('[data-choice="'+id+'"]').click({timeout:6500});
    const close = async()=>{
      await page.locator("#dlgClose").click();
      await page.waitForFunction(()=>!window.frame.dialogue);
    };
    try {
      await installSnapshotReader(page);
      await page.addInitScript(mobile=>{
        localStorage.setItem("lc_onboard_v1","1");
        localStorage.setItem("lc_audio_v1",JSON.stringify({music:!mobile,sfx:false,voice:false}));
        window.beds=[];
        window.Audio=class extends Audio {
          constructor(src){super(src);window.beds.push(this)}
        };
        const send=WebSocket.prototype.send;
        WebSocket.prototype.send=function(data) {
          if(typeof data==="string" && data.includes('"auth"')){
            window.approach=(x,y)=>this.send(JSON.stringify({type:"intent.move",x,y}));
            this.addEventListener("message",e=>{
              const msg=window.readGameMessage(e);
              if(msg.type==="snapshot")window.frame=msg.data;
            });
          }
          return send.call(this,data);
        };
      },mobile);
      await page.goto(process.env.PLAYTEST_URL??"http://localhost:5173");
      await page.locator("#nameInput").fill("Show Test");
      await page.locator("#realmInput").fill("show-"+Date.now().toString(36));
      await page.locator("#joinBtn").click();
      await page.waitForFunction(()=>window.frame?.you);
      const room=await page.evaluate(()=>window.frame.buildings.find(b=>b.id==="club_neon"));
      await page.evaluate(b=>window.approach(b.doorX+.5,b.doorY-.5),room);
      await page.waitForFunction(b=>{
        const s=window.frame,u=s.units.find(u=>u.isPlayerLeader&&u.posseId===s.you.posseId);
        return Math.hypot(u.x-b.doorX-.5,u.y-b.doorY+.5)<.32;
      },room,{timeout:45000});
      await page.waitForTimeout(850);
      if(mobile) await tap(viewport.width/2-32,viewport.height/2+16);
      else await page.keyboard.press("e");
      await page.waitForFunction(()=>window.frame.you.insideBuildingId==="club_neon",null,{timeout:9000});
      await page.waitForTimeout(900);
      await shot("entrance");
      // The room stays centred at the initial fit zoom until the player zooms manually.
      const zoom=mobile ? viewport.width/686 : (viewport.height-118)/586;
      function project(p,z) {
        const x=p.x-TWISTER.x-TWISTER.w/2,y=p.y-TWISTER.y-TWISTER.h/2;
        return [viewport.width/2+(mobile?0:95)+(x-y)*32*zoom,
                viewport.height/2+((x+y)*16+(mobile?18:70)-z)*zoom];
      }
      const dancers=await page.evaluate(()=>window.frame.units.filter(u=>u.dancerKey));
      assert.equal(dancers.length,5);
      for(const key of ["a","d","e","b","c"]) {
        const artist=dancers.find(u=>u.dancerKey===key);
        const xy=project(artist,TWISTER.rise+37);
        if(key==="a"&&!mobile) {
          await page.mouse.move(...xy);
          await page.waitForTimeout(350);
          await shot("hover");
        }
        await tap(...xy);
        await page.waitForFunction(k=>window.frame.dialogue?.dancerKey===k,key,{timeout:7500});
        const cash=await page.evaluate(()=>window.frame.you.cash);
        await choice("story_dancer");
        for(const stage of [1,2]) {
          await choice("tip_dancer");
          await page.waitForFunction(stage=>{
            const img=document.querySelector("#dlgPortrait");
            return window.frame.dialogue?.revealStage===stage && img.complete && img.naturalWidth>0;
          },stage,{timeout:6500});
        }
        if (key==="d" || key==="e")await shot(key);
        assert.equal(await page.evaluate(()=>window.frame.you.cash),cash-170);
        await close();
      }
      await tap(...project(CLUB_STATIONS[0],34));
      if(!mobile) {
        for(const [id,file] of [["neon","neon-blackout"],["action","neon-heist-run"]]) {
          await choice(id);
          await page.waitForFunction(name=>window.beds.some(a=>a.src.includes(name)&&!a.paused&&a.currentTime>.12),file);
        }
      }
      await choice("sunset");
      await page.waitForFunction(()=>window.frame.you.clubTrack==="sunset");
      if(!mobile)await page.waitForFunction(()=>window.beds.some(a=>a.src.includes("sunset-mile")&&!a.paused&&a.currentTime>.12));
      await close();
      await tap(...project(CLUB_STATIONS[1],25));
      await choice("deal");
      await choice("higher");
      await close();
      await shot("finale");
      const regulars=await page.evaluate(()=>window.frame.units.filter(u=>u.npcRole==="regular"));
      assert.equal(regulars.length,9);
      for (const guest of regulars) {
        const xy=project(guest,17);
        if(!mobile && guest.id==="guest_mac"){
          await page.mouse.move(...xy);
          await page.waitForTimeout(250);
          await shot("guest-hover");
        }
        await tap(...xy);
        await page.waitForFunction(()=>!!window.frame.dialogue,null,{timeout:7500});
        assert.equal(await page.evaluate(()=>window.frame.dialogue.npcId),guest.id,"tap "+guest.name);
        if(guest.id==="guest_mac") {
          await shot("chat");
          const cash=await page.evaluate(()=>window.frame.you.cash);
          await choice("guest_story");
          await page.waitForFunction(()=>window.frame.dialogue?.text.includes("pianos"));
          await choice("guest_round");
          await choice("guest_sign");
          await page.waitForFunction(id=>window.frame.units.some(u=>u.id===id && u.kind==="goon" && u.trade==="heavy"),guest.id);
          assert.equal(await page.evaluate(()=>window.frame.you.cash),cash-175);
          continue;
        }
        if(guest.id==="guest_kit"){
          const cash=await page.evaluate(()=>window.frame.you.cash);
          await choice("guest_rob");
          await page.waitForFunction(c=>window.frame.you.cash>c,cash);
          await choice("guest_fight");
          await page.waitForFunction(()=>window.frame.dialogue?.brawl);
          const rep=await page.evaluate(()=>window.frame.you.rep);
          for(let i=0;i<3;i++){
            const move=await page.evaluate(()=>window.frame.dialogue.brawl.windup);
            const counter={hook:"duck",jab:"parry",rush:"step"}[move];
            await page.waitForTimeout(480);
            if(i===1) await shot("fight");
            await page.locator('#dlgChoices [data-choice$="_'+counter+'"]').click({timeout:5000});
            await page.waitForFunction(goal=>window.frame.dialogue?.brawl?.you===goal,i+1);
          }
          assert.equal(await page.evaluate(()=>window.frame.you.rep),rep+1);
        }
        await close();
      }
      console.log(label,"PASS nine regulars, conversation, drink, hire, robbery, bar fight");
      const [exitX,exitY]=project({x:room.exitX+.5,y:room.exitY+.5},4);
      if(!mobile){
        await page.mouse.move(exitX,exitY);
        await page.waitForFunction(()=>document.querySelector("canvas").style.cursor==="pointer");
        await shot("exit");
      }
      // Tap near the edge, outside the tile itself on a narrow screen.
      await tap(exitX+(mobile?27:0),exitY);
      await page.waitForFunction(()=>!window.frame.you.insideBuildingId,null,{timeout:8500});
      assert.deepEqual(errors,[]);
      console.log(label,"PASS five performers, both tips, jukebox, cards, exit");
    } catch(error) {
      await shot("failure");
      console.error(errors);
      throw error;
    } finally { await page.close(); }
  }
} finally { await browser.close(); }
