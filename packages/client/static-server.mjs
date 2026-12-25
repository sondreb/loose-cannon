/**
 * Zero-dependency static file server for Azure App Service (Linux/Windows).
 * Serves Vite build output and falls back to index.html for SPA routes.
 */
import { createServer } from "node:http";
import { createGzip } from "node:zlib";
import { pipeline } from "node:stream";
import { readFile, stat } from "node:fs/promises";
import { join, extname, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const ROOT = process.env.STATIC_ROOT
  ? process.env.STATIC_ROOT
  : join(__dirname, "dist");
const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.HOST || "0.0.0.0";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".webp": "image/webp",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".glb": "model/gltf-binary",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".map": "application/json",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json",
};

function safePath(urlPath) {
  const decoded = decodeURIComponent((urlPath || "/").split("?")[0] || "/");
  const cleaned = normalize(decoded).replace(/^(\.\.(\/|\\|$))+/, "");
  const rel = cleaned.replace(/^[/\\]+/, "");
  return join(ROOT, rel || "index.html");
}

async function readMaybe(file) {
  try {
    const st = await stat(file);
    if (st.isDirectory()) return null;
    return await readFile(file);
  } catch {
    return null;
  }
}

const server = createServer(async (req, res) => {
  if (req.url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    res.end(JSON.stringify({ ok: true, app: "loose-cannon-client", release: process.env.LC_RELEASE || "local" }));
    return;
  }

  let file = safePath(req.url || "/");
  let body = await readMaybe(file);
  if (!body) {
    // directory or missing → try index.html in path, then SPA fallback
    body = await readMaybe(join(file, "index.html"));
  }
  if (!body) {
    body = await readMaybe(join(ROOT, "index.html"));
    file = join(ROOT, "index.html");
  }
  if (!body) {
    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("Not found");
    return;
  }

  const ext = extname(file).toLowerCase();
  const headers = {
    "Content-Type": MIME[ext] || "application/octet-stream",
    "Content-Length": body.length,
    "Cache-Control":
      ext === ".html" || ext === ""
        ? "no-cache"
        : "public, max-age=86400",
  };
  // The detailed character models carry a lot of compressible geometry.
  // Stream the compressed variant so inspection can start on slower links.
  if (ext === ".glb") {
    headers.Vary = "Accept-Encoding";
    const acceptsGzip = (req.headers["accept-encoding"] ?? "").split(",").some(value => {
      const match = /^gzip(?:\s*;\s*q=([\d.]+))?$/i.exec(value.trim());
      return match && Number(match[1] ?? 1) > 0;
    });
    if (acceptsGzip) {
      delete headers["Content-Length"];
      headers["Content-Encoding"] = "gzip";
      res.writeHead(200, headers);
      if (req.method === "HEAD") return res.end();
      const gzip = createGzip({ level: 1 });
      pipeline(gzip, res, error => { if (error) res.destroy(); });
      gzip.end(body);
      return;
    }
  }
  // Browsers seek the matching bar of the alternate mix during a crossfade.
  // Support single byte ranges even when the rest of the audio isn't cached.
  if (ext === ".mp3" || ext === ".wav") {
    headers["Accept-Ranges"] = "bytes";
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? "");
    if (range && (range[1] || range[2]) && req.method === "GET") {
      const size = body.length;
      const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
      const end = range[1] && range[2] ? Math.min(size - 1, Number(range[2])) : size - 1;
      if (start > end) {
        res.writeHead(416, { "Content-Range": `bytes */${size}` });
        res.end();
        return;
      }
      headers["Content-Range"] = `bytes ${start}-${end}/${size}`;
      headers["Content-Length"] = end - start + 1;
      res.writeHead(206, headers);
      res.end(body.subarray(start, end + 1));
      return;
    }
  }
  res.writeHead(200, headers);
  res.end(body);
});

server.listen(PORT, HOST, () => {
  console.log(`Loose Cannon client static server on http://${HOST}:${PORT} (root=${ROOT})`);
});
