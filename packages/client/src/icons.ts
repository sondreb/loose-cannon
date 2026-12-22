import type { ArmorId, WeaponId } from "@loose-cannon/shared";

const cache = new Map<string, string>();

function canvas(size = 40): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, s = 2): void {
  ctx.fillStyle = color;
  ctx.fillRect(x * s, y * s, s, s);
}

function frame(
  ctx: CanvasRenderingContext2D,
  size: number,
  active: boolean,
  locked: boolean,
): void {
  ctx.fillStyle = locked ? "#151515" : active ? "#2a2410" : "#12121a";
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = active ? "#ffcc33" : locked ? "#2a2a2a" : "#4a4a55";
  ctx.lineWidth = active ? 2 : 1;
  ctx.strokeRect(1, 1, size - 2, size - 2);
}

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
  const gradient=(name:string,a:string,b:string,c:string)=>
    `<linearGradient id="${name}" x2="0" y2="1"><stop stop-color="${a}"/><stop offset=".42" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;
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

export function armorIconDataUrl(
  id: ArmorId,
  opts?: { active?: boolean; locked?: boolean },
): string {
  const active = !!opts?.active;
  const locked = !!opts?.locked;
  const key = `a:${id}:${active}:${locked}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const size = 40;
  const [c, ctx] = canvas(size);
  frame(ctx, size, active, locked);

  const ink = locked ? "#3a3a3a" : "#e0d8c8";
  const mid = locked ? "#2a2a2a" : "#5a6558";
  const leather = locked ? "#2a2a2a" : "#6a4a30";
  const accent = locked ? "#333" : active ? "#ffcc33" : "#8faf8f";
  const p = (x: number, y: number, col = ink) => px(ctx, x, y, col);

  switch (id) {
    case "none":
      for (let x = 5; x <= 14; x++) for (let y = 7; y <= 14; y++) p(x, y, mid);
      p(4, 7, mid);
      p(3, 8, mid);
      p(15, 7, mid);
      p(16, 8, mid);
      p(9, 6, ink);
      p(10, 6, ink);
      break;
    case "leather":
      for (let x = 4; x <= 15; x++) for (let y = 6; y <= 14; y++) p(x, y, leather);
      p(3, 7, leather);
      p(16, 7, leather);
      p(8, 9, accent);
      p(11, 9, accent);
      p(9, 5, ink);
      p(10, 5, ink);
      break;
    case "kevlar":
      for (let x = 5; x <= 14; x++) for (let y = 6; y <= 14; y++) p(x, y, mid);
      for (let x = 6; x <= 13; x++) {
        p(x, 8, accent);
        p(x, 11, accent);
      }
      p(9, 5, ink);
      p(10, 5, ink);
      break;
    case "plate":
      for (let x = 4; x <= 15; x++) for (let y = 5; y <= 14; y++) p(x, y, mid);
      for (let x = 5; x <= 14; x++) for (let y = 7; y <= 12; y++) p(x, y, accent);
      p(9, 4, ink);
      p(10, 4, ink);
      break;
  }

  if (locked) {
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.fillRect(0, 0, size, size);
  }

  const url = c.toDataURL("image/png");
  cache.set(key, url);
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
