import { FACES, BUILDS, DYES, classicLook, parseLook, type BossLook, type UnitPublic, type Face, type Dye } from "@loose-cannon/shared";
import { wardrobe } from "./styleCatalog";
import { syncCrewModelPreview } from "./crewModelPreview";
import "./bossStyle.css";

const key=(name:string)=>"lc_boss_v1:"+name.trim().slice(0,20).toLowerCase();
export function savedLook(name:string) {
  try { return parseLook(JSON.parse(localStorage.getItem(key(name)) || "null")); } catch { return; }
}
export function storeLook(name:string,look:BossLook) {
  try { localStorage.setItem(key(name),JSON.stringify(look)); return true; } catch { return false; }
}

const dyes=Object.keys(DYES) as Dye[];
function pick<T>(choices:readonly T[]):T { return choices[Math.floor(Math.random()*choices.length)]; }
const faceNames=["Crop","Pompadour","Beanie","Slick","Shaved","Punk","Quiff","Top knot","Waves","Platinum","Blonde","Curls","Bob","Auburn","Long hair","Mohawk"];

export function createBossStyle(boss:()=>UnitPublic|undefined, commit:(look:BossLook)=>void, refresh:()=>void) {
  const modal=document.getElementById("crewEditorModal")!;
  const panel=document.getElementById("bossStyle")!;
  const model=document.getElementById("crewEditorModel")!;
  const save=document.getElementById("saveStyle") as HTMLButtonElement;
  const undo=document.getElementById("undoStyle") as HTMLButtonElement;
  const caption=document.getElementById("styleCaption")!;
  const tabs=modal.querySelectorAll<HTMLButtonElement>(".crew-sections button");
  let draft:BossLook|undefined;
  let initial:BossLook|undefined;

  const button=(field:keyof BossLook,value:string,title:string,html:string)=>
    '<button type="button" data-field="'+field+'" data-value="'+value+'" title="'+title+'" aria-label="'+title+'">'+html+'</button>';
  function group(field:keyof BossLook,title:string,buttons:string[]) {
    return '<section class="pick-'+field+'" aria-label="'+title+'"><h3>'+title+'<span></span></h3><div>'+buttons.join("")+'</div></section>';
  }
  function swatches(field:"coat"|"pants",name:string) {
    return group(field,name,dyes.map(dye=>button(field,dye,dye,'<i style="--dye:'+DYES[dye]+'"></i>')));
  }
  function setup(){
    panel.innerHTML=
      group("face","Face & hair",FACES.map((id,i)=>button("face",id,faceNames[i],'<img alt="" src="/art/crew/'+id+'.jpg">')))+
      group("build","Build",BUILDS.map(type=>button("build",type,type,type)))+
      group("outfit","Outfit",FACES.map((id,i)=>button("outfit",id,wardrobe[id].name,
        '<i style="background-position:'+(i%8)*100/7+'% '+Math.floor(i/8)*100+'%"></i>')))+
      swatches("coat","Top")+swatches("pants","Trousers");
  }
  function update(){
    const unit=boss();
    if(!draft || !unit) return;
    if(!panel.childElementCount) setup();
    for(const b of panel.querySelectorAll<HTMLButtonElement>("button")) {
      const active=draft[b.dataset.field as keyof BossLook]===b.dataset.value;
      b.setAttribute("aria-pressed",String(active));
      if(active) b.closest("section")!.querySelector("span")!.textContent=b.title;
    }
    const changed=JSON.stringify(draft)!==JSON.stringify(initial);
    save.disabled=undo.disabled=!changed;
    const outfit=wardrobe[draft.outfit].name;
    caption.textContent=unit.name+" · "+draft.build+" / "+outfit;
    syncCrewModelPreview(model,{...unit,portrait:draft.face,look:draft},true);
  }
  function show(section:string) {
    const unit=boss();
    if(section==="style" && !unit) return;
    modal.dataset.section=section;
    for (const tab of tabs) tab.setAttribute("aria-pressed",String(tab.dataset.section===section));
    if(section==="style" && unit){
      initial ??= unit.look ?? classicLook(unit.portrait as Face);
      draft ??= {...initial};
      update();
    } else refresh();
    for(const el of modal.querySelectorAll(".crew-editor-body,.crew-editor-main"))el.scrollTop=0;
  }
  for(const tab of tabs)tab.onclick=()=>show(tab.dataset.section!);
  panel.onclick=e=>{
    const btn=(e.target as HTMLElement).closest<HTMLButtonElement>("button[data-field]");
    if(!btn || !draft) return;
    draft=parseLook({...draft,[btn.dataset.field!]:btn.dataset.value}) ?? draft;
    update();
  };
  document.getElementById("randomStyle")!.onclick=()=>{
    draft={face:pick(FACES),outfit:pick(FACES),build:pick(BUILDS),coat:pick(dyes),pants:pick(dyes)};
    update();
  };
  undo.onclick=()=>{ if(initial)draft={...initial}; update(); };
  save.onclick=()=>{
    if(!draft) return;
    commit(draft);
    draft=initial=undefined;
    show("crew");
  };
  return {
    show,
    get active(){return modal.dataset.section==="style";},
    close(){draft=initial=undefined; show("crew");},
  };
}
