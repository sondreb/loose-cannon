import { tsImport } from "tsx/esm/api";
const { applySnapshotDelta } = await tsImport("../../packages/shared/src/protocol.ts", import.meta.url);

// Observe the wire independently of the renderer, including older full-frame servers.
export async function installSnapshotReader(page) {
  await page.addInitScript({ content: `{
    const frames = new WeakMap();
    const apply = ${applySnapshotDelta.toString()};
    window.readGameMessage = event => {
      const m = JSON.parse(event.data);
      if (m.type === "snapshot.delta") {
        m.data = apply(frames.get(event.target), m.data);
        m.type = "snapshot";
      }
      if (m.type === "snapshot") frames.set(event.target, m.data);
      return m;
    };
  }` });
}
