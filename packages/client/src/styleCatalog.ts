import type { Face } from "@loose-cannon/shared";

// Dye keys match the base materials exported by portrait-cast.js.
export const wardrobe: Record<Face, { skin:string; coat:string; name:string }> = {
  "goon-m-01": { skin:"965939", coat:"593824", name:"Shearling" },
  "goon-m-02": { skin:"cc8860", coat:"a83c2b", name:"Speedway" },
  "goon-m-03": { skin:"a66944", coat:"39363a", name:"Fixer" },
  "goon-m-04": { skin:"c18461", coat:"383337", name:"Financier" },
  "goon-m-05": { skin:"b57b55", coat:"473a32", name:"Veteran" },
  "goon-m-06": { skin:"d5936f", coat:"e7d3b6", name:"Ivory" },
  "goon-m-07": { skin:"854929", coat:"413434", name:"Kingpin" },
  "goon-m-08": { skin:"b77750", coat:"dfccb3", name:"Tech" },
  "goon-f-01": { skin:"ce855c", coat:"282323", name:"Driver" },
  "goon-f-02": { skin:"c57a54", coat:"872923", name:"Brawler" },
  "goon-f-03": { skin:"d59574", coat:"423940", name:"Hacker" },
  "goon-f-04": { skin:"e1a27d", coat:"c19a6e", name:"Trench" },
  "goon-f-05": { skin:"d9956d", coat:"852421", name:"Rusty Nail" },
  "goon-f-06": { skin:"88472d", coat:"29252a", name:"Enforcer" },
  "goon-f-07": { skin:"e3a583", coat:"201d24", name:"Socialite" },
  "goon-f-08": { skin:"c88357", coat:"493027", name:"Gunslinger" },
};
