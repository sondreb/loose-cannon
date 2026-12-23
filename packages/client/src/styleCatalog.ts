import type { Face } from "@loose-cannon/shared";

// Material keys from scripts/art/portrait-cast.js. Original sRGB colors identify dye slots, including textured cloth.
export const wardrobe:Record<Face,{skin:string;coat:string;name:string}> = {
  "goon-m-01": {skin:"ae7052",coat:"202431",name:"Biker"},
  "goon-m-02": {skin:"ab735d",coat:"812963",name:"Pinstripe"},
  "goon-m-03": {skin:"d39c7f",coat:"242a35",name:"Patches"},
  "goon-m-04": {skin:"b27751",coat:"352328",name:"Waistcoat"},
  "goon-m-05": {skin:"d49354",coat:"a52c24",name:"Plaid"},
  "goon-m-06": {skin:"c28c78",coat:"694196",name:"Hoodie"},
  "goon-m-07": {skin:"c17a5b",coat:"b52988",name:"Silk"},
  "goon-m-08": {skin:"aa8675",coat:"1b2531",name:"Vest"},
  "goon-f-01": {skin:"ac674a",coat:"24202c",name:"Leather"},
  "goon-f-02": {skin:"f3d4cc",coat:"a9c5db",name:"Chrome"},
  "goon-f-03": {skin:"e1a177",coat:"ff2483",name:"Leopard"},
  "goon-f-04": {skin:"84452f",coat:"20202b",name:"Denim"},
  "goon-f-05": {skin:"ebc1ae",coat:"ae1528",name:"Brocade"},
  "goon-f-06": {skin:"d79165",coat:"536579",name:"Match"},
  "goon-f-07": {skin:"bd865b",coat:"b42923",name:"Race"},
  "goon-f-08": {skin:"e5ae94",coat:"28212f",name:"Studs"},
};
