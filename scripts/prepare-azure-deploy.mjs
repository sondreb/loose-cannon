/**
 * Builds production deploy packages for Azure App Service (code deploy, not containers).
 *
 * Outputs:
 *   deploy/server/  — bundled Node WebSocket game server (ws + in-memory world)
 *   deploy/client/  — Vite SPA + tiny static server
 *   --playtest builds a standalone loopback copy under deploy/playtest instead.
 *
 * Env:
 *   VITE_WS_URL — WebSocket URL baked into the client (default: beta Azure server)
 */
import { build } from "esbuild";
import { cp, mkdir, rm, writeFile, readFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const playtest = process.argv.includes("--playtest");
const deployRoot = join(root, "deploy", playtest ? "playtest" : "");
const serverOut = join(deployRoot, "server");
const clientOut = join(deployRoot, "client");
// Stamp the running processes. During a slot warm-up the old processes may
// still answer /health even though the files on disk have already changed.
const define = { "process.env.LC_RELEASE": JSON.stringify(process.env.GITHUB_SHA || "local") };

const WS_URL = playtest
  ? "ws://127.0.0.1:8731"
  : process.env.VITE_WS_URL || "wss://loose-cannon-beta-server.azurewebsites.net";

function run(cmd, args, env = {}) {
  console.log(`> ${cmd} ${args.join(" ")}`);
  const r = spawnSync(cmd, args, {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, ...env },
    shell: process.platform === "win32",
  });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

async function prepareServer() {
  await rm(serverOut, { recursive: true, force: true });
  await mkdir(serverOut, { recursive: true });

  console.log("\n=== Bundle server (esbuild) ===");
  await build({
    entryPoints: [join(root, "packages/server/src/index.ts")],
    define,
    bundle: true,
    platform: "node",
    format: "esm",
    target: "node20",
    outfile: join(serverOut, "index.js"),
    // Keep ws external so native optional deps resolve from node_modules
    external: ["ws"],
    sourcemap: !playtest,
    logLevel: "info",
  });

  const pkg = {
    name: "loose-cannon-server",
    private: true,
    version: "0.1.0",
    type: "module",
    engines: { node: ">=20" },
    scripts: {
      start: "node index.js",
    },
    dependencies: {
      ws: "^8.18.1",
    },
  };
  await writeFile(join(serverOut, "package.json"), JSON.stringify(pkg, null, 2) + "\n");

  console.log("\n=== npm install server production deps ===");
  const inst = spawnSync("npm", ["install", "--omit=dev", "--no-audit", "--no-fund"], {
    cwd: serverOut,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (inst.status !== 0) process.exit(inst.status ?? 1);

  await writeFile(
    join(serverOut, "web.config"),
    `<?xml version="1.0" encoding="utf-8"?>
<!-- IISNode / Azure Windows fallback; Linux uses npm start -->
<configuration>
  <system.webServer>
    <handlers>
      <add name="iisnode" path="index.js" verb="*" modules="iisnode"/>
    </handlers>
    <rewrite>
      <rules>
        <rule name="Node">
          <match url="/*" />
          <action type="Rewrite" url="index.js" />
        </rule>
      </rules>
    </rewrite>
    <webSocket enabled="true" />
  </system.webServer>
</configuration>
`,
  );

  console.log("Server package ready:", serverOut);
}

async function prepareClient() {
  await rm(clientOut, { recursive: true, force: true });
  await mkdir(clientOut, { recursive: true });

  console.log("\n=== Build client (Vite) ===");
  console.log("VITE_WS_URL =", WS_URL);
  const dist = join(clientOut, "dist");
  const args = ["run", "build", "-w", "@loose-cannon/client"];
  if (playtest) args.push("--", "--outDir", "../../deploy/playtest/client/dist");
  run("npm", args, {
    VITE_WS_URL: WS_URL,
  });

  if (!playtest) await cp(join(root, "packages/client/dist"), dist, { recursive: true });
  await build({
    entryPoints: [join(root, "packages/client/static-server.mjs")],
    define,
    platform: "node",
    format: "esm",
    target: "node20",
    outfile: join(clientOut, "static-server.mjs"),
  });

  const pkg = {
    name: "loose-cannon-client",
    private: true,
    version: "0.1.0",
    type: "module",
    engines: { node: ">=20" },
    scripts: {
      start: "node static-server.mjs",
    },
  };
  await writeFile(join(clientOut, "package.json"), JSON.stringify(pkg, null, 2) + "\n");

  // Ensure Vite index is present
  const index = await readFile(join(dist, "index.html"), "utf8").catch(() => null);
  if (!index) {
    console.error("Client build missing dist/index.html");
    process.exit(1);
  }

  console.log("Client package ready:", clientOut);
}

await prepareServer();
await prepareClient();
if (playtest) {
  await cp(join(root, "scripts/playtest/play.mjs"), join(deployRoot, "play.mjs"));
  await writeFile(join(deployRoot, "Play.cmd"), '@echo off\r\ncd /d "%~dp0"\r\nnode play.mjs\r\nif errorlevel 1 pause\r\n');
}
console.log("\nPackages ready under", deployRoot);
