import type { Graphics, Text } from "pixi.js";

type Box = { left: number; right: number; top: number; bottom: number };
type Tag = {
  id: string; name: Text; role?: Text; gear?: Text;
  priority: number; hover: boolean; mine: boolean;
};

/** Work in unzoomed, projected world pixels, after all the bodies are known.
 * Label positions are visual only. Aim, health and selection stay on the unit. */
export class StreetLabels {
  private tags: Tag[] = [];
  private occupied: Box[] = [];

  add(tag: Tag, x: number, top: number, foot: number) {
    this.tags.push(tag);
    this.occupied.push({left:x-18, right:x+18, top, bottom:foot+10});
  }

  private overlap(x: number, y: number, w: number, h: number): Box | undefined {
    for (const b of this.occupied) {
      if (x < b.right && x+w > b.left && y < b.bottom && y+h > b.top) return b;
    }
  }

  draw(g: Graphics) {
    // Never let a depth-sort change swap two names when the crew walk abreast.
    this.tags.sort((a,b) => b.priority-a.priority || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    for (const {name,role,mine,priority} of this.tags) {
      const w = Math.max(name.width, role?.width ?? 0) + 12;
      const h = name.height + (role?.height ?? 0) + 4;
      const cx = name.x + name.width/2, foot = name.y + name.height;
      let best = Infinity, x = cx, y = foot;
      const limit = priority === 0 ? 45 : priority === 1 ? 76 : Infinity;
      for (const dx of [0, -w*.55, w*.55, -w, w]) {
        const left = cx + dx - w/2;
        let top = foot + 2 - h;
        for (;;) {
          const cost = foot+2-h-top + Math.abs(dx)*.76;
          if (cost >= best || cost > limit) break;
          const hit = this.overlap(left,top,w,h);
          if (!hit) {
            best=cost;
            x=cx+dx;
            y=top+h-2;
            break;
          }
          top = hit.top - h - .5;
        }
        if (!best) break;
      }
      // Keep ambient names local in a crowd. Hover always wins a slot.
      if (!Number.isFinite(best)) {
        name.visible = false;
        if (role) role.visible = false;
        continue;
      }
      name.x = x-name.width/2;
      name.y = y-name.height;
      if (role) { role.x=x-role.width/2; role.y=name.y-role.height; }
      this.occupied.push({left:x-w/2,right:x+w/2,top:y+2-h,bottom:y+2});
      if (best > 0) {
        g.moveTo(cx,foot+2).lineTo(x,y)
          .stroke({color:mine ? 0xffd576 : 0xceddeb,width:1,alpha:.56});
      }
    }
    // Layer the plates above every leader line, including those of rear units.
    for (const {name,role,mine,hover,gear} of this.tags) {
      if (name.visible && (mine || hover || role?.visible)) {
        const width = Math.max(name.width,role?.width ?? 0)+8;
        const left = name.x+(name.width-width)/2, top = role?.y ?? name.y;
        g.roundRect(left,top-1,width,name.y+name.height-top+2,2)
          .fill({color:0x151114,alpha:hover ? .94 : .78});
        if (mine || hover) {
          g.roundRect(left,top-1,2,name.height+2,1).fill(hover ? 0xffeed0 : 0xffbd38);
        }
      }
      // Equipment is secondary to every name, role and health bar.
      if (!gear) continue;
      const {x,y,width,height} = gear;
      if (this.overlap(x,y,width,height)) gear.visible=false;
      else this.occupied.push({left:x,right:x+width,top:y,bottom:y+height});
    }
    this.tags.length = this.occupied.length = 0;
  }
}
