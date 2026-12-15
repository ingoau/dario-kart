import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import net from 'node:net';
import test from 'node:test';
import { createServer } from 'vite';

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      srv.close((err) => {
        if (err) reject(err);
        else resolve(addr.port);
      });
    });
    srv.on('error', reject);
  });
}

async function waitForHttp(url, timeoutMs = 12000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return res;
    } catch {
      // retry until server boots
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

test('cover art asset is preserved identically in public and assets', async () => {
  const [assetBuf, publicBuf] = await Promise.all([
    readFile('assets/dario-kart.png'),
    readFile('public/dario-kart.png'),
  ]);
  assert.ok(publicBuf.length > 100_000, 'cover art should be full resolution PNG');
  assert.equal(Buffer.compare(assetBuf, publicBuf), 0, 'public/dario-kart.png must match assets/dario-kart.png');
});

test('all 3 tracks have valid right-handed frames and zero self-intersections', async () => {
  const vite = await createServer({
    configFile: false,
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });
  try {
    const tracksMod = await vite.ssrLoadModule('/src/game/tracks.ts');
    const trackIds = ['rainbow', 'circuit', 'foundry'];

    for (const id of trackIds) {
      const data = tracksMod.buildTrackData(id);
      assert.ok(data.length > 800, `${id} track length should be > 800m, got ${data.length}`);
      assert.equal(data.samples.length, 640);

      // Verify right-handed orthonormal frames at every sample
      for (const s of data.samples) {
        assert.ok(Number.isFinite(s.position.x) && Number.isFinite(s.position.y) && Number.isFinite(s.position.z));
        const dotTR = Math.abs(s.tangent.dot(s.right));
        const dotTU = Math.abs(s.tangent.dot(s.up));
        const dotRU = Math.abs(s.right.dot(s.up));
        assert.ok(dotTR < 1e-4 && dotTU < 1e-4 && dotRU < 1e-4, `${id} frame not orthogonal`);

        // det([right, up, -tangent]) == (right x up) . (-tangent) == +1
        const cross = s.right.clone().cross(s.up);
        const det = cross.dot(s.tangent.clone().negate());
        assert.ok(Math.abs(det - 1) < 1e-3, `${id} frame det should be +1, got ${det}`);
      }

      // Check zero self-intersections between non-adjacent samples
      const deckWidth = (data.config.roadHalfWidth + data.config.shoulderWidth) * 2;
      const n = data.samples.length;
      for (let i = 0; i < n; i += 4) {
        for (let j = i + 24; j < n; j += 4) {
          const cyclicGap = Math.min(j - i, n - (j - i));
          if (cyclicGap < 24) continue;
          const dist = data.samples[i].position.distanceTo(data.samples[j].position);
          assert.ok(
            dist > deckWidth * 1.15,
            `${id} track self-intersection / near-overlap at samples ${i} and ${j}: dist=${dist.toFixed(1)}m <= ${(deckWidth * 1.15).toFixed(1)}m`
          );
        }
      }

      // Verify minimap points stay inside [0, 1]
      for (const pt of data.minimapPoints) {
        assert.ok(pt.x >= 0 && pt.x <= 1 && pt.y >= 0 && pt.y <= 1, `${id} minimap out of bounds`);
      }
    }
  } finally {
    await vite.close();
  }
});

test('physics engine: rocket start, 3-tier drift, items, anti-cheat laps, and finish', async () => {
  const vite = await createServer({
    configFile: false,
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });
  try {
    const tracksMod = await vite.ssrLoadModule('/src/game/tracks.ts');
    const physicsMod = await vite.ssrLoadModule('/src/game/physics.ts');

    const track = tracksMod.buildTrackData('rainbow');
    const world = physicsMod.createPhysicsWorld(track, '100cc');
    const player = physicsMod.getPlayerRacer(world);

    const idle = { gas: false, brake: false, left: false, right: false, drift: false, item: false, lookBack: false };
    const gas = { ...idle, gas: true };

    // Wait 2.1s, then hold gas for 1.1s to hit Rocket Start sweet spot!
    let rocketFired = false;
    for (let step = 0; step < 195; step++) {
      const inp = step < 126 ? idle : gas;
      const evs = physicsMod.stepPhysicsWorld(world, inp, 1 / 60);
      if (evs.some((e) => e.type === 'rocket_start' && e.isPlayer)) {
        rocketFired = true;
      }
    }
    assert.ok(world.started, 'race should start after countdown');
    assert.ok(rocketFired, 'holding gas in 2->1 window should trigger rocket start');
    assert.ok(player.boostTimer > 0.5, 'rocket start should grant boost');

    // Test 3-tier drift mini-turbo charge & release
    player.boostTimer = 0;
    player.boostStrength = 0;
    player.speed = 45;
    player.lateral = 0;
    player.heading = 0;
    let maxDriftTier = 0;
    for (let step = 0; step < 165; step++) {
      const driftInp = { ...gas, right: true, drift: true };
      physicsMod.stepPhysicsWorld(world, driftInp, 1 / 60);
      if (player.driftTier > maxDriftTier) maxDriftTier = player.driftTier;
      // Keep centered so guardrail doesn't interrupt test
      player.lateral = 0;
    }
    assert.equal(maxDriftTier, 3, 'holding drift for ~2.5s should reach tier 3 ultra mini-turbo');

    // Release drift -> triggers Ultra Mini-Turbo boost!
    const releaseEvents = physicsMod.stepPhysicsWorld(world, gas, 1 / 60);
    assert.ok(
      releaseEvents.some((e) => e.type === 'boost' && e.isPlayer && e.tier === 3),
      'releasing tier 3 drift should trigger tier 3 boost event'
    );

    // Test item usage (banana drop + green shell + red shell + star)
    player.heldItem = 'banana';
    player.heldItemCharges = 1;
    physicsMod.stepPhysicsWorld(world, { ...gas, item: true }, 1 / 60);
    assert.ok(world.hazards.some((h) => h.active && h.type === 'banana'), 'banana should spawn hazard');

    player.heldItem = 'red_shell';
    player.heldItemCharges = 1;
    physicsMod.stepPhysicsWorld(world, { ...gas, item: true }, 1 / 60);
    assert.ok(world.projectiles.some((p) => p.active && p.type === 'red_shell'), 'red shell should spawn projectile');

    player.heldItem = 'star';
    player.heldItemCharges = 1;
    physicsMod.stepPhysicsWorld(world, { ...gas, item: true }, 1 / 60);
    assert.ok(player.starTimer > 6, 'star should grant invincibility');

    // Test checkpoint anti-cheat: jumping straight to lap*length without hitting checkpoints should NOT increment lap
    const startLap = player.lap;
    player.lapCheckpoint = 0;
    player.totalS = startLap * track.length + 10;
    physicsMod.stepPhysicsWorld(world, gas, 1 / 60);
    assert.equal(player.lap, startLap, 'cannot skip lap without checkpoints');

    // Test legitimate sequential 3-lap progression finishes the race cleanly
    for (let lapIdx = 1; lapIdx <= track.config.laps; lapIdx++) {
      player.lap = lapIdx;
      player.lapCheckpoint = 0;
      for (const frac of [0.3, 0.65, 0.9, 1.01]) {
        player.totalS = (lapIdx - 1 + frac) * track.length;
        physicsMod.stepPhysicsWorld(world, gas, 1 / 60);
      }
    }
    assert.equal(player.finished, true, 'completing 3 legitimate laps should finish the race');
    assert.ok(player.finishTime !== null && player.finishTime > 0, 'finishTime should be recorded');
    assert.equal(player.lapTimes.length, 3, 'all 3 lap split times should be recorded');
  } finally {
    await vite.close();
  }
});

test('production server renders Dario Kart 8 Deluxe HTML and serves cover art', async () => {
  const port = await getFreePort();
  const proc = spawn('./node_modules/.bin/vinext', ['start', '-p', String(port), '-H', '127.0.0.1'], {
    env: { ...process.env, WRANGLER_LOG_PATH: '.wrangler/wrangler.log' },
    stdio: 'ignore',
    detached: true,
  });

  try {
    const baseUrl = `http://127.0.0.1:${port}`;
    const res = await waitForHttp(baseUrl);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /Dario Kart 8 Deluxe/i);
    assert.match(html, /\/dario-kart\.png/);
    assert.match(html, /ANTHROPIC/i);
    assert.match(html, /Rainbow Starway/i);
    assert.match(html, /Anthropic Circuit/i);
    assert.match(html, /Alignment Foundry/i);

    const imgRes = await fetch(`${baseUrl}/dario-kart.png`);
    assert.equal(imgRes.status, 200);
    const imgBytes = Buffer.from(await imgRes.arrayBuffer());
    const expectedBytes = await readFile('assets/dario-kart.png');
    assert.equal(Buffer.compare(imgBytes, expectedBytes), 0, 'served /dario-kart.png must match exact cover art');
  } finally {
    try {
      process.kill(-proc.pid, 'SIGTERM');
    } catch {
      proc.kill('SIGTERM');
    }
    await new Promise((r) => setTimeout(r, 200));
  }
});
