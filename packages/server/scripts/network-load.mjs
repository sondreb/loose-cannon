/** Exercise the installed Mode A server on loopback, never a public realm.
 * npm run test:load -- 24 8   (moving players, measured seconds) */
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
import WebSocket from "ws";
import { applySnapshotDelta, PROTOCOL_VERSION } from "@loose-cannon/shared";

const players = Number(process.argv[2] ?? 16);
const seconds = Number(process.argv[3] ?? 6);
assert.ok(Number.isInteger(players) && players > 0 && players <= 128);
assert.ok(seconds >= 1 && seconds <= 60);
const url = new URL(process.env.WS_URL ?? "ws://127.0.0.1:3001");
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(url.hostname));
const realm = "load-" + Date.now().toString(36);
const clients = [];
let steering;
try {
  for (let i = 0; i < players; i++) {
    const ws = new WebSocket(url);
    const c = { ws, frames: 0, maxGap: 0, moves: 0 };
    clients.push(c);
    ws.on("open", () => ws.send(JSON.stringify({
      type: "auth", protocolVersion: PROTOCOL_VERSION, realm, name: "Runner" + i, deltas: true,
    })));
    ws.on("message", data => {
      const m = JSON.parse(data);
      if (m.type === "auth.fail") throw new Error(m.reason);
      if (m.type === "snapshot") c.snap = m.data;
      if (m.type !== "snapshot.delta") return;
      const before = c.snap;
      c.snap = applySnapshotDelta(before, m.data);
      c.maxGap = Math.max(c.maxGap, c.snap.tick - before.tick);
      const boss = c.snap.units.find(u => u.posseId === c.snap.you.posseId && u.isPlayerLeader);
      if (c.last && (boss.x !== c.last.x || boss.y !== c.last.y)) c.moves++;
      c.last = boss;
      c.frames++;
    });
    if (i % 4 === 3) await wait(80);
  }
  const deadline = Date.now() + 15000;
  while (!clients.every(c => c.frames && c.snap.presence.length === players)) {
    assert.ok(Date.now() < deadline, "timed out waiting for all players and delta streams");
    await wait(50);
  }
  let n = 0;
  steering = setInterval(() => {
    const seq = 1 + Math.floor(n++ / 12);
    clients.forEach(({ ws }, i) => {
      const direction = (seq + i) % 2 ? 1 : -1;
      ws.send(JSON.stringify({ type: "intent.dir", seq, dx: i % 4 < 2 ? direction : 0, dy: i % 4 < 2 ? 0 : direction }));
    });
  }, 50);
  await wait(1200);
  for (const c of clients) {
    c.bytes = c.ws._socket.bytesRead;
    c.start = c.snap.tick;
    c.frames = c.maxGap = c.moves = 0;
  }
  const start = performance.now();
  await wait(seconds * 1000);
  const elapsed = (performance.now() - start) / 1000;
  const rates = clients.map(c => (c.ws._socket.bytesRead - c.bytes) * 8 / elapsed / 1000);
  const average = list => list.reduce((a,b) => a+b, 0) / list.length;
  const rounded = x => +x.toFixed(2);
  console.log({
    players, seconds: rounded(elapsed),
    ticksPerSecond: rounded(average(clients.map(c => c.snap.tick - c.start)) / elapsed),
    minFramesPerSecond: rounded(Math.min(...clients.map(c => c.frames)) / elapsed),
    maxTickGap: Math.max(...clients.map(c => c.maxGap)),
    meanDownKbps: rounded(average(rates)), maxDownKbps: rounded(Math.max(...rates)),
  });
  for (const c of clients) {
    assert.equal(c.ws.readyState, WebSocket.OPEN);
    assert.ok(c.moves > 0 && c.snap.you.moveAck?.seq > 0, "each leader must actually move");
    assert.ok(c.frames / elapsed > 10, "starved client");
    assert.ok(c.snap.units.every(u => u.posseId === c.snap.you.posseId || !u.ownedWeapons));
  }
} finally {
  clearInterval(steering);
  for (const { ws } of clients) ws.close();
}
