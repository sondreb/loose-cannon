// The downloaded build includes both servers. Keep this world on this PC,
// separate from local development, and shut both down when this process exits.
import { spawn } from "node:child_process";

const home = "http://127.0.0.1:8730";
process.env.LC_LOOPBACK = "1";
process.env.PORT = "8731";
await import("./server/index.js");
process.env.PORT = "8730";
process.env.HOST = "127.0.0.1";
delete process.env.STATIC_ROOT;
await import("./client/static-server.mjs");

console.log(`Play Loose Cannon at ${home}. Press Ctrl+C to stop and reset this world.`);
if (process.platform === "win32" && !process.argv.includes("--no-open")) {
  spawn("explorer.exe", [home], { stdio: "ignore" }).on("error", () => {
    console.log(`Open ${home} in your browser.`);
  });
}
