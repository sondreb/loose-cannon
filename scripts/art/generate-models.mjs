/** Rebuild original GLB assets and eight-direction, animated Pixi atlases.
 * npm install; node scripts/art/generate-models.mjs
 * Uses installed Edge on Windows; otherwise `npx playwright install chromium`.
 * Nothing is uploaded: all modeling, export, rendering, and PNG encoding is local.
 */
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { mkdir, writeFile, access, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../../', import.meta.url));
const output = path.join(root, 'packages/client/public/art');
const bundle = await build({ entryPoints: [path.join(root, 'scripts/art/model-studio.js')], bundle: true, write: false, format: 'esm', target: 'es2022' });
const server = createServer(async (req, res) => {
  if (/^\/portraits\/(?:crew\/goon-(?:[mf]-0[1-8]|f-(?:09|1[0-2]))|fighter|specialist|gambler|bartender-male|bartender-female-?2?|club-female-2)\.jpg$/.test(req.url)) {
    res.setHeader('Content-Type','image/jpeg');
    res.end(await readFile(path.join(output,req.url.slice(11))));
    return;
  }
  res.setHeader('Content-Type', req.url === '/studio.js' ? 'text/javascript' : 'text/html');
  res.end(req.url === '/studio.js' ? bundle.outputFiles[0].text : '<!doctype html><meta charset="utf-8"><script type="module" src="/studio.js"></script>');
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
let browser;
try {
  const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
  const hasEdge = await access(edge).then(() => true, () => false);
  browser = await chromium.launch({ headless: true, ...(hasEdge ? { executablePath: edge } : {}), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage();
  page.on('console', message => { if (message.type() === 'log') console.log(message.text()); });
  page.on('pageerror', error => console.error(error));
  await page.exposeFunction('saveAsset', async (name, base64) => {
    const folder = process.argv.includes('--proof') ? path.join(root,'playtest-out') : output;
    const target = path.resolve(folder, name);
    if (!target.startsWith(path.resolve(folder) + path.sep)) throw new Error('Asset path escapes output');
    await mkdir(path.dirname(target), { recursive: true });
    // Leave unchanged models alone when rebuilding the lineup under a running Vite watcher.
    const data = Buffer.from(base64, 'base64');
    const previous = await readFile(target).catch(error => {
      if (error.code !== 'ENOENT') throw error;
      return null;
    });
    if (previous?.equals(data)) return;
    await writeFile(target, data);
    console.log('Saved', name);
  });
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  await page.waitForFunction(() => window.studioReady, { timeout: 30000 });
  await page.evaluate(options => window.generateAssets(options), {
    only: process.argv.find(arg=>arg.startsWith("--only="))?.slice(7),
    burns: process.argv.includes("--burns"),
    wardrobe: process.argv.includes("--wardrobe"),
    cast: process.argv.includes('--cast'), proof: process.argv.includes('--proof')
  });
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
}
