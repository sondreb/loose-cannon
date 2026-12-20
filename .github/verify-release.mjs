import { readFile } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";

const { GITHUB_SHA: expected, CLIENT_APP_NAME, SERVER_APP_NAME } = process.env;
if (!expected || !CLIENT_APP_NAME || !SERVER_APP_NAME) throw new Error("Missing beta release metadata");
const login = await readFile(new URL("../deploy/client/dist/index.html", import.meta.url), "utf8");

async function check(site, role) {
  const origin = `https://${site}.azurewebsites.net`;
  const request = { signal: AbortSignal.timeout(10000), redirect: "error" };
  const response = await fetch(`${origin}/health`, request);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  if (!response.headers.get("content-type")?.includes("application/json")) throw new Error("No health response");
  const info = await response.json();
  if (!info.ok || info.app !== `loose-cannon-${role}` || info.release !== expected) {
    throw new Error("Expected release is not serving yet");
  }
  if (role === "client") {
    const page = await fetch(origin, request);
    if (!page.ok || await page.text() !== login) throw new Error("Game page differs from the build");
  }
}

// App Service can continue routing requests to the old worker for over a minute.
const deadline = Date.now() + 240000;
for (;;) {
  const results = await Promise.allSettled([check(SERVER_APP_NAME, "server"), check(CLIENT_APP_NAME, "client")]);
  const message = results.map(r => r.status === "fulfilled" ? "ready" : r.reason.message);
  console.log(`Server ${message[0]} / Client ${message[1]}`);
  if (results.every(r => r.status === "fulfilled")) break;
  if (Date.now() >= deadline) throw new Error(`Beta failed to serve ${expected}`);
  await sleep(6000);
}
console.log(`Verified both apps and the game page for ${expected}`);
