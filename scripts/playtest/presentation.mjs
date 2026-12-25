import { installSnapshotReader } from "./snapshots.mjs";
/** Live Vite/Mode A browser checks; day/night snapshots are separate renderer fixtures. */
import { chromium } from 'playwright';
import { mkdir, writeFile, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const baseUrl = process.env.PLAYTEST_URL || 'http://127.0.0.1:5173';
const healthUrl = process.env.PLAYTEST_HEALTH_URL || 'http://127.0.0.1:3001/health';
const lag = process.argv.includes('--lag');

// Optional real-server exercise. Model TCP head-of-line blocking by delivering
// queued messages in order, including bursts after a delayed packet.
async function simulateLag(page) {
  await page.addInitScript(host => {
    function delayed(forward) {
      let count = 0;
      const queue = [];
      function drain() {
        while (queue.length && queue[0].due <= performance.now()) forward(queue.shift().data);
        if (queue.length) setTimeout(drain, Math.max(1, queue[0].due - performance.now()));
      }
      return data => {
        queue.push({data, due: performance.now() + 100 + (++count % 7 === 0 ? 65 : 0)});
        if (queue.length === 1) drain();
      };
    }
    window.WebSocket = class extends WebSocket {
      constructor(url, protocols) {
        super(url, protocols);
        if (new URL(url).host !== host) return;
        this.outbound = delayed(data => {
          if (this.readyState === WebSocket.OPEN) super.send(data);
        });
        const inbound = delayed(data => {
          if (this.readyState === WebSocket.OPEN) this.dispatchEvent(new MessageEvent("message", { data }));
        });
        this.addEventListener("message", event => {
          if (!event.isTrusted) return;
          event.stopImmediatePropagation();
          inbound(event.data);
        });
      }
      send(data) {
        if (this.outbound) this.outbound(data);
        else super.send(data);
      }
    };
  }, new URL(healthUrl).host);
}
const out = new URL('../../playtest-out/', import.meta.url);
const pathFor = name => fileURLToPath(new URL(name, out));
await mkdir(out, { recursive: true });
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const hasEdge = await access(edge).then(() => true, () => false);
const browser = await chromium.launch({ headless: true, ...(hasEdge ? { executablePath: edge } : {}), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const failures = [], report = [];
await writeFile(pathFor('presentation-report.json'), JSON.stringify({ status: 'running', startedAt: new Date().toISOString() }, null, 2));

function observeErrors(page, label) {
  let navigations = 0;
  page.on('framenavigated', frame => {
    if (frame === page.mainFrame() && ++navigations > 1) failures.push(`${label}: client navigated during QA; keep source changes/HMR paused`);
  });
  page.on('pageerror', error => failures.push(`${label}: ${error.message}`));
  page.on('response', response => { if (response.status() >= 400) failures.push(`${label}: ${response.status()} ${response.url()}`); });
}
async function assertRealmReleased(realm) {
  for (let attempt = 0; attempt < 30; attempt++) {
    const health = await fetch(healthUrl).then(response => response.json());
    if (!(realm in health.byRealm)) return;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error(`QA realm retained sessions after its socket closed: ${realm}`);
}
async function closeGameSocket(page) {
  if (page.isClosed()) return;
  await page.evaluate(async () => {
    await Promise.all([...(window.qaGame?.sockets ?? [])].map(socket => {
      if (socket.readyState === WebSocket.CLOSED) return;
      return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Game socket did not close')), 3000);
        socket.addEventListener('close', () => { clearTimeout(timeout); resolve(); }, { once: true });
        socket.close(1000, 'Presentation QA complete');
      });
    }));
  });
}
async function diagnose(page) {
  return page.evaluate(() => {
    const qa = window.qaGame, s = qa?.snapshot;
    return { gameVisible: !document.querySelector('#game')?.classList.contains('hidden'), loginError: document.querySelector('#loginError')?.textContent,
      authCount: qa?.authCount, auth: qa?.auth, events: qa?.events, snapshot: s?.you, rendered: window.qaView?.lastSnap?.you,
      leader: window.qaView?.leaderWorldPos(), crew: s?.units.filter(unit => unit.posseId === s.you.posseId).map(({ id, x, y }) => ({ id, x, y })) };
  });
}
async function screenPoint(page, target) {
  return page.evaluate(target => {
    const view = window.qaView;
    const o = view.screenToWorld(0, 0), px = view.screenToWorld(1, 0), py = view.screenToWorld(0, 1);
    const ax = px.x-o.x, ay = px.y-o.y, bx = py.x-o.x, by = py.y-o.y;
    const dx = target.x-o.x, dy = target.y-o.y, det = ax*by-ay*bx;
    return { x: (dx*by-dy*bx)/det, y: (ax*dy-ay*dx)/det };
  }, target);
}
async function doorScreenPoint(page, exit = false) {
  const bar = await page.evaluate(() => window.qaGame.snapshot.buildings.find(b => b.id === 'bar_rusty'));
  return screenPoint(page, { x: (exit ? bar.exitX : bar.doorX)+0.5, y: (exit ? bar.exitY : bar.doorY)+0.5 });
}

async function checkStreetMovement(page) {
  // Click the street outside Pawn-O-Matic from the starting block.
  for (let i = 0; i < 5; i++) await page.keyboard.press('-');
  await page.waitForFunction(() => window.qaView.getZoom() < .67);
  const target = await page.evaluate(() => {
    const pawn = window.qaGame.snapshot.buildings.find(b => b.id === 'shop_pawn');
    return { x: pawn.doorX + .5, y: pawn.doorY + 4.5 };
  });
  const point = await screenPoint(page, target);
  await page.mouse.click(point.x, point.y);
  await page.waitForFunction(({ x, y }) => {
    const s = window.qaGame.snapshot, boss = s.units.find(u => u.posseId === s.you.posseId && u.isPlayerLeader);
    return Math.hypot(boss.x-x, boss.y-y) < .4 && window.qaView.distToLeader(x,y) < .5;
  }, target);

  // Require both authoritative movement and visible travel in the intended direction.
  for (const [key, dx, dy] of [['s',1,1], ['ArrowUp',-1,-1], ['a',-1,1], ['ArrowRight',1,-1]]) {
    const start = await page.evaluate(() => window.qaView.leaderWorldPos());
    if (lag) {
      // Release on local feedback. Waiting for a round trip before releasing
      // can take a fast runner out of the test area on slower renderers.
      await page.keyboard.down(key);
      try {
        await page.waitForFunction(({ start, dx, dy }) => {
          const p = window.qaView.leaderWorldPos();
          return (p.x-start.x)*dx > .5 && (p.y-start.y)*dy > .5;
        }, { start, dx, dy }, { timeout: 4000 });
      } finally { await page.keyboard.up(key); }
      await page.waitForFunction(({ start, dx, dy }) => {
        const s = window.qaGame.snapshot, boss = s.units.find(u => u.posseId === s.you.posseId && u.isPlayerLeader);
        return s.you.action === 'IDLE' && (boss.x-start.x)*dx > .5 && (boss.y-start.y)*dy > .5 &&
          Math.hypot(boss.x-start.x, boss.y-start.y) < 6 && window.qaView.distToLeader(boss.x,boss.y) < .15;
      }, { start, dx, dy }, { timeout: 4000 });
      continue;
    }
    await page.keyboard.down(key);
    try {
      await page.waitForFunction(({ start, dx, dy }) => {
        const s = window.qaGame.snapshot, boss = s.units.find(u => u.posseId === s.you.posseId && u.isPlayerLeader);
        return [boss, window.qaView.leaderWorldPos()].every(p =>
          (p.x-start.x)*dx > .5 && (p.y-start.y)*dy > .5 && Math.hypot(p.x-start.x,p.y-start.y) < 6);
      }, { start, dx, dy }, { timeout: 4000 });
    } finally { await page.keyboard.up(key); }
    await page.waitForFunction(() => {
      const s = window.qaGame.snapshot, boss = s.units.find(u => u.posseId === s.you.posseId && u.isPlayerLeader);
      return s.you.action === 'IDLE' && window.qaView.distToLeader(boss.x,boss.y) < .15;
    });
  }
  await page.keyboard.press('Home');
}

async function checkCrewToggle(page, mobile) {
  const button = page.getByRole('button', { name: 'Your crew', exact: true });
  assert.equal(await button.getAttribute('aria-expanded'), String(!mobile));
  for (const expanded of [mobile, !mobile]) {
    if (mobile) await button.tap();
    else if (expanded) await page.keyboard.press('Enter');
    else await button.click();
    assert.equal(await button.getAttribute('aria-expanded'), String(expanded));
    assert.equal(await page.locator('#posseList').isVisible(), expanded);
    assert.equal(await page.locator('#openFullEditor').isVisible(), expanded);
    if (!expanded) {
      const box = await page.locator('#possePanel').boundingBox();
      assert(box.width < 160 && box.height <= 46, 'Folded roster leaves the street clickable');
    }
  }
}

async function checkTouchHud(page) {
  const original = page.viewportSize();
  for (const [width, height] of [[320, 568], [667, 375], [844, 390]]) {
    await page.setViewportSize({ width, height });
    await page.waitForFunction(w => innerWidth === w, width);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const layout = await page.evaluate(() => {
      const box = selector => document.querySelector(selector).getBoundingClientRect();
      const controls = ['.mob-joy-base', '#mobChat', '#mobMode', '#mobSettings'].map(box);
      const coach = box('#tutorialHud');
      return {
        fits: controls.every((r, i) => r.left >= (controls[i-1]?.right ?? 0) &&
          r.right <= innerWidth && r.bottom <= innerHeight && r.width >= 44 && r.height >= 44),
        clear: controls.every(r => r.top >= coach.bottom || r.right <= coach.left || r.left >= coach.right),
        hint: document.querySelector('#tutorialHud').textContent,
      };
    });
    assert(layout.fits && layout.clear, 'Touch layout at ' + width + 'x' + height);
    assert.doesNotMatch(layout.hint, /WASD|Press E/);
    await page.screenshot({path: pathFor('touch-' + width + '.png')});
  }
  await page.setViewportSize(original);
  for (const attack of [true, false]) {
    await page.locator('#mobMode').tap();
    assert.equal(await page.locator('#mobMode').getAttribute('aria-pressed'), String(attack));
    assert.equal(await page.locator('#mobMode .attack-symbol').isVisible(), attack);
    assert.equal(await page.locator('#mobMode .use-symbol').isVisible(), !attack);
  }
  const pad = await page.locator('.mob-joy-base').boundingBox();
  const start = await page.evaluate(() => window.qaView.leaderWorldPos());
  const finger = { x: pad.x + pad.width / 2, y: pad.y + pad.height / 2 };
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  try {
    await touch('touchStart', [finger]);
    await touch('touchMove', [{ ...finger, y: finger.y - 32 }]);
    await page.waitForFunction(start => {
      const p = window.qaView.leaderWorldPos();
      return p.x < start.x - .7 && p.y < start.y - .7;
    }, start, { timeout: 4000 });
    await touch('touchMove', [finger]);
    await page.waitForFunction(start => {
      const s = window.qaGame.snapshot, boss = s.units.find(u => u.posseId === s.you.posseId && u.isPlayerLeader);
      return s.you.moveAck?.steering === false && boss.x < start.x - .4 && boss.y < start.y - .4 &&
        window.qaView.distToLeader(boss.x,boss.y) < .1;
    }, start, { timeout: 4000 });
  } finally {
    await touch('touchEnd', []);
    await cdp.detach();
  }
}

async function checkDisconnect(page, mobile) {
  await closeGameSocket(page);
  await page.locator('#disconnected').waitFor();
  await page.keyboard.press('Escape');
  assert(await page.locator('#returnToTitle').isVisible());
  if (mobile) await page.touchscreen.tap(65, 250);
  else await page.mouse.click(985, 330);
  await page.keyboard.down('w');
  await page.waitForTimeout(450);
  await page.keyboard.up('w');
  assert(await page.evaluate(() => {
    const s = window.qaGame.snapshot, boss = s.units.find(u => u.posseId === s.you.posseId && u.isPlayerLeader);
    return window.qaView.distToLeader(boss.x, boss.y) < .1 && !window.qaView.visuals.get(boss.id).predicted;
  }), 'No phantom click or keyboard movement after socket close');
}
async function renderFixtures(context, snapshot, label) {
  // No login or gameplay socket: these explicitly test the renderer under controlled light.
  const page = await context.newPage();
  observeErrors(page, `${label}-fixture`);
  await page.goto(baseUrl, { waitUntil: 'networkidle' });
  await page.evaluate(async snapshot => {
    const { WorldView } = await import('/src/worldView.js');
    const canvas = document.querySelector('#canvas');
    document.body.replaceChildren(canvas);
    const view = new WorldView(canvas); await view.init();
    window.qaFixture = { view, snapshot };
  }, snapshot);
  for (const [scene, dayPhase, weather] of [['day', 'day', 'clear'], ['night', 'night', 'rain']]) {
    await page.evaluate(({ dayPhase, weather }) => {
      const { view, snapshot } = window.qaFixture;
      view.applySnapshot({ ...snapshot, dayPhase, weather, fx: [] });
    }, { dayPhase, weather });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: pathFor(`${label}-${scene}-fixture.png`) });
  }
  // Freeze snapshots at spawn, as during a network stall before a close event.
  // Previously the click travelled all the way to the shop, then steering
  // snapped the leader back to the phone on the first frame.
  const lead = await page.evaluate(() => {
    const { view, snapshot } = window.qaFixture;
    const start = view.leaderWorldPos();
    const pawn = snapshot.buildings.find(b => b.id === 'shop_pawn');
    view.predictClickMove(pawn.doorX + .5, pawn.doorY + 4.5);
    for (let i = 0; i < 60; i++) view.stepPrediction(1/30);
    const click = view.distToLeader(start.x, start.y);
    view.setLocalPrediction(1, -1);
    view.stepPrediction(1/30);
    return [click, view.distToLeader(start.x, start.y)];
  });
  assert(lead.every(d => d > 0 && d <= .701), 'Click and keyboard share the same prediction limit');
  await page.close();
}

try {
  for (const mobile of [false, true]) {
    const label = mobile ? 'mobile' : 'desktop';
    const realm = `presentation-${label}-${Date.now().toString(36)}`;
    const context = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1 });
    const page = await context.newPage(); observeErrors(page, label);
    try {
      if (lag) await simulateLag(page);
      await installSnapshotReader(page);
      await page.addInitScript(() => {
        localStorage.setItem('lc_onboard_v1', '1');
        localStorage.setItem('lc_audio_v1', JSON.stringify({ music: false, sfx: false, voice: false }));
        const send = WebSocket.prototype.send;
        WebSocket.prototype.send = function (data) {
          let message; try { message = JSON.parse(String(data)); } catch { /* Vite has a separate socket. */ }
          if (message?.type === 'auth') {
            const qa = window.qaGame ??= { socket: this, sockets: new Set(), authCount: 0, events: [], terrain: {} };
            qa.sockets.add(this);
            qa.authCount++;
            if (qa.authCount === 1) {
              // Registered after GameSocket's handler. Observe, never rewrite incoming data.
              this.addEventListener('message', event => {
                const msg = window.readGameMessage(event);
                if (msg.type === 'auth.ok') qa.auth = msg;
                if (msg.type === 'snapshot') {
                  qa.snapshot = msg.data;
                  if (qa.terrain.mapRevision !== msg.data.mapRevision) qa.terrain = { mapRevision: msg.data.mapRevision };
                  for (const key of ['floors', 'blocked']) if (msg.data[key]) qa.terrain[key] = msg.data[key];
                } else qa.events = [...qa.events, msg].slice(-15);
              });
            }
          }
          return send.call(this, data);
        };
      });
      await page.goto(baseUrl, { waitUntil: 'networkidle' });
      // Capture the real renderer instance without changing initialization or snapshots.
      await page.evaluate(async () => {
        const loaded = performance.getEntriesByType('resource').find(entry => /\/src\/worldView\.(ts|js)(\?|$)/.test(entry.name));
        if (!loaded) throw new Error('Cannot find the actual loaded WorldView module');
        // Vite appends HMR timestamps: a bare import would create a different class.
        const { WorldView } = await import(loaded.name); const init = WorldView.prototype.init;
        WorldView.prototype.init = function (...args) { window.qaView = this; return init.apply(this, args); };
      });
      await page.screenshot({ path: pathFor(`${label}-login.png`) });
      await page.locator('#nameInput').fill(`${label}QA`); await page.locator('#realmInput').fill(realm);
      await page.locator('#joinBtn').click();
      await page.waitForFunction(() => window.qaGame?.snapshot?.you && window.qaGame.auth);
      assert.equal(await page.locator('#game').isVisible(), true, JSON.stringify(await diagnose(page)));
      assert.equal(await page.evaluate(() => window.qaGame.authCount), 1, 'Exactly one game authentication');
      await page.waitForFunction(() => window.qaView?.lastSnap?.you.characterId === window.qaGame.auth.characterId);
      await page.waitForTimeout(1000);
      await page.screenshot({ path: pathFor(`${label}-live-street.png`) });
      const fixture = await page.evaluate(() => ({ ...window.qaGame.snapshot, ...window.qaGame.terrain }));
      if (mobile) await checkTouchHud(page);
      await checkCrewToggle(page, mobile);
      if (!mobile) await checkStreetMovement(page);
      const movement = await page.evaluate(() => {
        const s = window.qaGame.snapshot, leaderId = s.posses.find(p => p.id === s.you.posseId).leaderId;
        const leader = s.units.find(u => u.id === leaderId), bar = s.buildings.find(b => b.id === 'bar_rusty');
        const target = { x: bar.doorX + 0.5, y: bar.doorY + 1.2 }; window.qaGame.target = target;
        window.qaGame.socket.send(JSON.stringify({ type: 'intent.move', ...target }));
        return { startingPosition: { x: leader.x, y: leader.y }, target };
      });
      await page.waitForFunction(() => {
        const qa = window.qaGame, s = qa.snapshot, leaderId = s.posses.find(p => p.id === s.you.posseId).leaderId;
        const leader = s.units.find(u => u.id === leaderId);
        return Math.hypot(leader.x - qa.target.x, leader.y - qa.target.y) < 0.3;
      }, null, { timeout: 30000 });
      await page.waitForFunction(() => window.qaView.distToLeader(window.qaGame.target.x, window.qaGame.target.y) < 0.4, null, { timeout: 5000 });
      await page.screenshot({ path: pathFor(`${label}-rusty-nail.png`) });
      if (mobile) {
        // Tap the rendered entrance in Use mode, using the inverse input transform.
        const point = await doorScreenPoint(page);
        await page.touchscreen.tap(point.x, point.y);
      } else { await page.locator('#canvas').focus(); await page.keyboard.press('e'); }
      await page.waitForFunction(() => window.qaGame.snapshot.you.insideBuildingId === 'bar_rusty', null, { timeout: 6000 });
      await page.waitForFunction(() => window.qaView.lastSnap.you.insideBuildingId === 'bar_rusty');
      await page.waitForTimeout(900);
      assert.match(await page.locator('#interiorPlaceName').textContent(), /rusty nail/i);
      await page.screenshot({ path: pathFor(`${label}-interior.png`) });
      // Regression: one door click from outside interaction range must walk and enter.
      const exitPoint = await doorScreenPoint(page, true);
      if (mobile) await page.touchscreen.tap(exitPoint.x, exitPoint.y);
      else await page.mouse.click(exitPoint.x, exitPoint.y);
      await page.waitForFunction(() => !window.qaGame.snapshot.you.insideBuildingId && !window.qaView.lastSnap.you.insideBuildingId);
      await page.evaluate(() => {
        const bar = window.qaGame.snapshot.buildings.find(b => b.id === 'bar_rusty');
        window.qaGame.target = { x: bar.doorX+0.5, y: bar.doorY+4.3 };
        window.qaGame.socket.send(JSON.stringify({ type: 'intent.move', ...window.qaGame.target }));
      });
      await page.waitForFunction(() => {
        const qa = window.qaGame, s = qa.snapshot, leaderId = s.posses.find(p => p.id === s.you.posseId).leaderId;
        const leader = s.units.find(u => u.id === leaderId);
        return Math.hypot(leader.x-qa.target.x, leader.y-qa.target.y) < 0.2 && window.qaView.distToLeader(qa.target.x, qa.target.y) < 0.3;
      });
      const farDoor = await doorScreenPoint(page);
      if (mobile) await page.touchscreen.tap(farDoor.x, farDoor.y);
      else await page.mouse.click(farDoor.x, farDoor.y);
      await page.waitForFunction(() => window.qaGame.snapshot.you.insideBuildingId === 'bar_rusty' && window.qaView.lastSnap.you.insideBuildingId === 'bar_rusty', null, { timeout: 8000 });
      report.push({ viewport: label, realm, ...movement, entered: 'bar_rusty', clickedExit: true, singleFarDoorClickEntered: true, livePhase: fixture.dayPhase, liveWeather: fixture.weather });
      await checkDisconnect(page, mobile); await assertRealmReleased(realm);
      await renderFixtures(context, fixture, label);
      console.log('PRESENTATION_OK', label, '(crew toggle, movement, entrance, disconnect, realm cleanup, stalled prediction, day/night fixtures)');
    } catch (error) {
      const diagnostic = await diagnose(page).catch(() => ({}));
      console.error('PRESENTATION_DIAGNOSTIC', JSON.stringify(diagnostic));
      await writeFile(pathFor('presentation-report.json'), JSON.stringify({ status: 'failed', report, failures, error: String(error), diagnostic }, null, 2));
      await page.screenshot({ path: pathFor(`${label}-failure.png`) }).catch(() => undefined);
      throw error;
    } finally { await closeGameSocket(page).catch(error => failures.push(error.message)); await context.close(); }
  }
  assert.deepEqual(failures, [], 'Browser runtime/network failures');
  await writeFile(pathFor('presentation-report.json'), JSON.stringify({ status: 'passed', lag, report, failures,
    note: 'Live screenshots and entrance checks use untouched server snapshots. Day/night images are isolated renderer fixtures from captured terrain; no gameplay sockets or weather overrides.' }, null, 2));
} finally { await browser.close(); }

