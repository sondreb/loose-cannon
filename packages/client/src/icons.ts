import type { ArmorId, WeaponId } from "@loose-cannon/shared";

const cache = new Map<string, string>();

const gradient=(name:string,a:string,b:string,c:string)=>
  `<linearGradient id="${name}" x2="0" y2="1"><stop stop-color="${a}"/><stop offset=".42" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;

/** High contrast side profiles, laid diagonally to keep both ammo corners clear. */
function arsenal(id: WeaponId): string {
  const metal = "url(#steel)", wood = "url(#walnut)", iron = "url(#blue)";
  const rect = (x:number,y:number,w:number,h:number,fill=iron,r=1) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
  const path = (d:string,fill=iron) => `<path d="${d}" fill="${fill}"/>`;
  const ribs = (x:number,y:number,h:number,n:number,spacing=4) =>
    Array.from({length:n},(_,i)=>rect(x+i*spacing,y,1.7,h,metal)).join("");
  const grip = path("M39 48H50L44 70H31Z",wood)+path("M48 51Q54 68 62 51","none");
  const stock = path("M2 43H27L36 40V54L26 52L4 62Z",wood)+rect(2,43,4,19);
  const receiver = rect(31,38,31,16)+rect(34,40,24,5,metal)+rect(49,41,6,4);
  switch(id) {
    case "pipe": return rect(4,43,93,13,metal)+rect(12,41,30,17)+ribs(15,42,15,5,6)+rect(86,40,12,19,metal)+rect(3,41,7,17,metal);
    case "switchblade": return rect(3,42,44,15,wood,6)+rect(8,46,5,5,metal)+rect(35,45,7,7,metal,4)+
      rect(44,38,4,23,"#ffcd73")+path("M48 43H102Q91 56 72 56H48Z",metal)+path("M51 47H86L51 51Z");
    case "pistol": return path("M22 41H73L69 52H47Q45 64 58 57L52 49H61Q64 66 41 64L35 80H14L24 54L16 49Z")+
      rect(13,28,76,17,metal,3)+rect(87,30,5,13)+rect(77,24,6,4,"#ff7331")+rect(16,24,7,4)+
      path("M27 50H43L33 76H17Z",wood)+ribs(18,30,13,5)+rect(48,31,20,6);
    case "uzi": return rect(6,35,79,21)+rect(83,39,15,10,metal)+rect(41,55,14,29,metal)+rect(38,53,19,15)+
      rect(12,31,62,6,metal)+rect(12,25,5,7)+rect(69,25,6,9)+rect(37,27,14,4,metal)+
      rect(60,39,20,21)+ribs(62,41,16,5)+rect(17,40,26,6,metal)+rect(10,47,7,4,"#ff7043");
    case "shotgun": return stock+rect(36,36,65,8,metal)+rect(43,44,50,5)+rect(27,37,27,15)+
      rect(30,39,17,5,metal)+rect(56,42,27,12,wood,4)+ribs(60,44,8,5)+rect(94,32,5,4,"#ff5835");
    case "tommy": return stock+grip+rect(46,39,54,7,metal)+path("M69 44H80L73 66L65 63Z",wood)+
      ribs(64,36,12,7)+rect(94,36,8,12)+receiver+
      '<circle cx="55" cy="58" r="14" fill="url(#blue)" stroke="#bccef5" stroke-width="2"/><circle cx="55" cy="58" r="7" fill="#161626" stroke="#ffba58" stroke-width="3"/>';
    case "minigun": return rect(8,36,39,27,metal,8)+rect(16,25,19,12)+rect(20,29,11,7,metal)+
      rect(4,40,12,20)+[36,44,52].map(y=>rect(45,y,54,7,metal)).join("")+
      rect(42,32,10,31)+rect(79,33,7,29)+rect(90,33,7,29)+rect(20,34,17,31)+
      Array.from({length:6},(_,i)=>rect(19-i*2,54+i*4,15,4,"#ffc35b")).join("");
    case "flamethrower": return '<path d="M9 44Q1 74 31 72T68 45" fill="none" stroke="#f9ac40" stroke-width="6"/>'+
      rect(4,32,41,28,"url(#tank)",12)+rect(11,31,5,30,metal)+rect(33,31,5,30,metal)+
      rect(20,27,8,6)+rect(43,39,44,10,metal)+rect(41,34,12,22)+rect(59,47,8,14)+
      rect(76,35,13,17)+ribs(76,36,15,3)+path("M89 48Q93 38 103 44L98 46L102 52Z","#ff842d");
  }
}

export function weaponIconDataUrl(id:WeaponId, opts?:{active?:boolean;locked?:boolean}):string {
  const {active,locked}=opts??{};
  const key=`w:${id}:${!!active}:${!!locked}`;
  const cached=cache.get(key);
  if(cached) return cached;
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
    <defs>${gradient("steel","#ffffff","#b9d9ec","#59647b")}${gradient("blue","#a2aec0","#536278","#141625")}
    ${gradient("walnut","#ffd594","#b85b25","#55221a")}${gradient("tank","#ffba65","#ff4225","#981124")}
    ${gradient("bg",active?"#654323":"#313747",active?"#36251c":"#1e2331","#101019")}</defs>
    <rect x="2" y="2" width="96" height="96" rx="9" fill="url(#bg)" stroke="${active?"#ffcb58":"#576070"}" stroke-width="${active?4:2}"/>
    <g transform="rotate(-36 50 50)" stroke="#100f19" stroke-width="1.65" stroke-linejoin="round" opacity="${locked?.39:1}">${arsenal(id)}</g>
    ${locked?'<path stroke="#e9e1da" stroke-width="3" d="M73 74l15 15m0-15L73 89"/>':""}
  </svg>`;
  const url="data:image/svg+xml,"+encodeURIComponent(svg);
  cache.set(key,url);
  return url;
}

/** A different silhouette for each armor tier, down to the small HUD slots. */
function armorArt(id:ArmorId):string {
  switch(id){
    case "none": return `
      <path fill="url(#cotton)" d="M37 13L18 21 5 43 24 53 29 42 26 86Q50 92 74 86L71 42 76 53 95 43 82 21 63 13Q51 24 37 13Z"/>
      <path fill="#232b35" d="M37 13Q50 20 63 13 61 30 50 30T37 13Z"/>
      <path fill="none" stroke="#ffedbe" d="M35 14Q49 51 65 14M10 41L24 48M90 41L76 48"/>
      <path fill="#566376" stroke="none" d="M29 42L37 51 32 78 31 61 27 72ZM71 54L61 79 70 72 72 85Z"/>
      <path fill="#b44733" d="M54 37H67L66 48 60 52 55 48Z"/> `;
    case "leather":return `
      <path fill="url(#hide)" d="M32 13L16 21 10 40 6 77 20 81 29 48 25 87 49 90 75 87 71 48 80 81 94 77 90 40 84 21 68 13Z"/>
      <path fill="#251a1b" d="M35 11L50 48 65 11Z"/>
      <path fill="#c4783e" d="M35 10L23 26 35 28 30 37 50 51ZM65 10L77 26 65 28 70 37 50 51Z"/>
      <path fill="none" stroke="#ffe2a3" d="M50 49V88M30 55L42 62M70 55L58 62M8 69L22 73M92 69L78 73"/>
      <path fill="#311d19" d="M25 78H75V87H25Z"/><rect x="44" y="78" width="12" height="9" rx="2" fill="#ecb165"/> `;
    case "kevlar":return `
      <path fill="#293437" d="M23 9H38V23H62V9H77L76 30 87 41 85 81 68 90H32L15 81 13 41 24 30Z"/>
      <path fill="url(#olive)" d="M28 10H36L39 28H61L64 10H72L70 35 80 43 77 81 64 86H36L23 81 20 43 30 35Z"/>
      <path fill="#1f3434" d="M31 37H69V52H31Z"/><path stroke="#f2dc94" stroke-width="5" d="M39 44H61"/>
      ${[25,43,61].map(x=>`<rect x="${x}" y="55" width="15" height="24" rx="3" fill="url(#olive)"/><path d="M${x} 62h15" stroke-width="4"/>`).join("")}`;
    case "plate":return `
      <path fill="#263344" d="M32 10L12 23 5 42 19 48 21 80 36 91H64L79 80 81 48 95 42 88 23 68 10Q50 29 32 10Z"/>
      <path fill="url(#steel)" d="M29 12L13 19 5 39 20 43 34 21ZM71 12L87 19 95 39 80 43 66 21Z"/>
      <path fill="url(#steel)" d="M34 23L50 29 66 23 79 42 69 59 50 65 31 59 21 42Z"/>
      <path fill="#52647a" d="M50 30L66 24 78 42 68 57 50 63Z"/>
      <path fill="url(#steel)" d="M27 60L50 68 73 60 71 71 50 78 29 71ZM29 74L50 81 71 74 68 84 50 90 32 84Z"/>
      <path stroke="#e9b95d" stroke-width="5" fill="none" d="M39 42L50 48 61 42"/> `;
  }
}

export function armorIconDataUrl(id:ArmorId, opts?:{ active?:boolean; locked?:boolean }):string {
  const {active,locked}=opts??{};
  const key="a:"+id+":"+!!active+":"+!!locked;
  const hit=cache.get(key);
  if(hit)return hit;
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
    <defs>${gradient("steel","#f4fbff","#b4d2ed","#50657c")}${gradient("hide","#ecae6b","#904125","#422026")}
    ${gradient("cotton","#ffedbb","#d1c3a8","#7d7982")}${gradient("olive","#aac499","#71906e","#35463e")}
    ${gradient("bg",active?"#654323":"#313747",active?"#36251c":"#1e2331","#101019")}</defs>
    <rect x="2" y="2" width="96" height="96" rx="9" fill="url(#bg)" stroke="${active?"#ffcb58":"#576070"}" stroke-width="${active?4:2}"/>
    <g stroke="#10121b" stroke-width="2.7" stroke-linejoin="round" opacity="${locked?.39:1}">${armorArt(id)}</g>
    ${locked?'<path stroke="#e9e1da" stroke-width="3" d="M73 74l15 15m0-15L73 89"/>':""}
  </svg>`;
  const url="data:image/svg+xml,"+encodeURIComponent(svg);
  cache.set(key,url);
  return url;
}

export const WEAPON_BAR_ORDER: WeaponId[] = [
  "pipe",
  "switchblade",
  "pistol",
  "uzi",
  "shotgun",
  "tommy",
  "minigun",
  "flamethrower",
];

export const ARMOR_BAR_ORDER: ArmorId[] = ["none", "leather", "kevlar", "plate"];
