import type { ServerMessage, SnapshotDelta, UnitPublic, WorldSnapshot } from "@loose-cannon/shared";

// Broadcast builds immutable public actor records once per tick. Every viewer
// can reuse the non-motion signature, never another player's private fields.
const bodies = new WeakMap<UnitPublic, string>();
function body(u: UnitPublic): string {
  let key = bodies.get(u);
  if (key == null) {
    key = JSON.stringify({ ...u, x: undefined, y: undefined, facing: undefined });
    bodies.set(u, key);
  }
  return key;
}

type Field = keyof WorldSnapshot;

/** Exists only for one broadcast. Never cache a viewer's inventory, money,
 * personal unlocks or a dancer's individual reveal stage as public state. */
export class SnapshotBatch {
  layers = new Map<string | null, {
    units: UnitPublic[];
    posses: WorldSnapshot["posses"];
    posseKey: string;
    personal: Map<string, number[]>;
    dancers: number[];
  }>();
  presence?: WorldSnapshot["presence"];
  presenceKey?: string;
  props?: WorldSnapshot["props"];
  buildings?: WorldSnapshot["buildings"];
  districts = new Map<number, WorldSnapshot["districts"]>();
  signatures = new Map<object, string>();
}

/** One baseline per socket. Advance it only for snapshots that will be sent. */
export class SnapshotStream {
  private tick?: number;
  private layer?: string | null;
  private units: UnitPublic[] = [];
  private fields = new Map<Field, string>();

  encode(s: WorldSnapshot, batch: SnapshotBatch): ServerMessage {
    const full = this.tick == null || this.layer !== s.you.insideBuildingId || s.floors != null;
    const d: SnapshotDelta = { base: this.tick ?? 0, tick: s.tick, fx: s.fx };
    // Compare serialized values, not references to live mission/inventory state.
    // Optional fields that disappear must be explicitly removed on the client.
    const seen = new Set<Field>();
    for (const field of Object.keys(s) as Field[]) {
      if (field === "units" || field === "tick" || field === "fx" || field === "floors" || field === "blocked") continue;
      const value = s[field];
      if (value === undefined) continue;
      seen.add(field);
      let key: string;
      if (typeof value === "object" && value !== null) {
        key = batch.signatures.get(value) ?? JSON.stringify(value);
        batch.signatures.set(value, key);
      } else key = JSON.stringify(value);
      if (this.fields.get(field) !== key) {
        this.fields.set(field, key);
        if (!full) Object.assign(d.state ??= {}, { [field]: value });
      }
    }
    for (const field of this.fields.keys()) {
      if (seen.has(field)) continue;
      this.fields.delete(field);
      (d.clear ??= []).push(field);
    }

    if (s.units.length !== this.units.length) d.count = s.units.length;
    for (let i = 0; i < s.units.length; i++) {
      const u = s.units[i], old = this.units[i];
      const key = body(u);
      if (full) continue;
      if (!old || body(old) !== key) {
        (d.units ??= []).push([i, u]);
      } else if (u.x !== old.x || u.y !== old.y || u.facing !== old.facing) {
        (d.units ??= []).push([i, Math.round(u.x * 1000), Math.round(u.y * 1000), u.facing]);
      }
    }
    this.tick = s.tick;
    this.units = s.units;
    this.layer = s.you.insideBuildingId;
    return full ? { type: "snapshot", data: s } : { type: "snapshot.delta", data: d };
  }
}
