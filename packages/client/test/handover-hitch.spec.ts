/**
 * SPEC §50.4.7 `handover-hitch.spec.ts` (Playwright, two zones; §20.10.3, spine §4.6, legacy-render-audit Q16):
 * crossing `mirevale → mire_route` — with `mire_route` preloaded: no frame > 33 ms, no full-screen fade, first
 * destination frame ≤ 250 ms after `handoverAck`; not preloaded: ≤ 1 500 ms.
 *
 * Runs the capture harness page (`/harness/shots?zone=mirevale&bg=1`: the real renderer, SceneDirector, zone adapter
 * with the neighbour skirt, background compile on as in the client) served from a fresh `vite build` of the harness
 * input, in the system Chrome with WebGPU. `__ewaHarness.handover(to, { preload })` crosses the way World3D does
 * (`director.loadZone` with the arrival focus, `renderer.prepareHandover` keeping the shared texture sets) while a
 * requestAnimationFrame loop ticks the world and records every frame gap.
 *
 * The millisecond thresholds are the SPEC's for the reference machine (RTX 3060 class, §50.2): they are asserted when
 * `EWA_REFERENCE_GPU=1`. On any other machine the measured numbers are attached (`handover-*.json`) and annotated, and
 * only the structural checks hold (the zone changed, the destination rendered, no fade). Run:
 * `npx playwright test packages/client/test/handover-hitch.spec.ts`.
 */
import { expect, test } from '@playwright/test';
/** `MOVEMENT.bikeSpeed` (@ewa/protocol): the protocol barrel pulls in Colyseus schema decorators Playwright's transform cannot run */
const BIKE_SPEED = 10.5;
import { PREPARE_EDGE_M, prepareLeadM } from '../src/scene/handoverPrepare';
import { buildHarness, freePort, serveBuild } from '../scripts/harness/common';
import type { PageServer } from '../scripts/harness/common';
import type { HandoverResult } from '../src/harness/HarnessWorld';

const REFERENCE = process.env['EWA_REFERENCE_GPU'] === '1';

test.use({
  viewport: { width: 1280, height: 720 },
  launchOptions: { args: ['--enable-unsafe-webgpu', '--enable-webgpu-developer-features', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] },
});

let server: PageServer | null = null;

test.beforeAll(async () => {
  test.setTimeout(300_000);
  // `EWA_HARNESS_NO_BUILD=1`: serve the bundle already in `EWA_HARNESS_BUILD_DIR` (an A/B of two builds)
  if (process.env['EWA_HARNESS_NO_BUILD'] !== '1') await buildHarness();
  server = await serveBuild(await freePort(5241));
});

test.afterAll(async () => {
  await server?.close();
  server = null;
});

interface HarnessWindow { __ewaHarness?: { ready: boolean; error: string | null; handover(to: string, o: { preload: boolean; approachMs?: number }): Promise<HandoverResult> } }

for (const preload of [true, false]) {
  test(`mirevale → mire_route handover (${preload ? 'preloaded' : 'not preloaded'})`, async ({ page }) => {
    test.setTimeout(1_200_000);
    await page.goto(`${server!.origin}/harness/shots?zone=mirevale&bg=1`);
    await page.waitForFunction(() => { const h = (window as unknown as HarnessWindow).__ewaHarness; return h !== undefined && (h.ready || h.error !== null); }, null, { timeout: 900_000, polling: 1000 });
    const error = await page.evaluate(() => (window as unknown as HarnessWindow).__ewaHarness!.error);
    expect(error).toBeNull();
    const r = await page.evaluate((p) => (window as unknown as HarnessWindow).__ewaHarness!.handover('mire_route', { preload: p }), preload);
    await test.info().attach(`handover-${preload ? 'preloaded' : 'cold'}.json`, { body: JSON.stringify(r, null, 2), contentType: 'application/json' });
    console.log(`[handover-hitch] ${JSON.stringify(r)}`);
    expect(r.zone).toBe('mire_route');
    expect(r.firstFrameMs).not.toBeNull();
    expect(r.fade).toBe(false);
    const limit = preload ? 250 : 1500;
    if (REFERENCE) {
      expect(r.firstFrameMs!).toBeLessThanOrEqual(limit);
      if (preload) expect(r.framesOver33).toBe(0);
    } else {
      test.info().annotations.push({
        type: 'not the reference GPU',
        description: `SPEC thresholds not asserted (EWA_REFERENCE_GPU unset): first destination frame ${r.firstFrameMs} ms (SPEC ≤ ${limit}), load ${r.loadMs} ms, max frame ${r.maxFrameMs} ms, ${r.framesOver33} of ${r.frames} frames > 33 ms`,
      });
    }
  });
}

/**
 * A rider (bike, `MOVEMENT.bikeSpeed`) reaching the edge: the prepare starts at the trigger point and the crossing comes
 * when the rider gets to the edge, prepared or not. `48 m`: the fixed trigger before 2026-12-10 (4.6 s of ride, under the
 * prepare's 3–4 s plus its texture load on the dev iGPU: the crossing finished the build itself, a hitch); `lead`:
 * World3D's speed-scaled trigger (`handoverPrepare.ts`, 9 s of ride). On the reference GPU the scaled trigger must leave
 * the crossing as smooth as a preloaded one (≤ 250 ms to the first destination frame, no frame > 33 ms).
 */
for (const [label, leadM] of [['48 m trigger', PREPARE_EDGE_M], ['speed-scaled trigger', prepareLeadM(BIKE_SPEED)]] as const) {
  test(`mirevale → mire_route handover on a bike (${label}, ${Math.round(leadM)} m)`, async ({ page }) => {
    test.setTimeout(1_200_000);
    const approachMs = Math.round((leadM / BIKE_SPEED) * 1000);
    await page.goto(`${server!.origin}/harness/shots?zone=mirevale&bg=1`);
    await page.waitForFunction(() => { const h = (window as unknown as HarnessWindow).__ewaHarness; return h !== undefined && (h.ready || h.error !== null); }, null, { timeout: 900_000, polling: 1000 });
    expect(await page.evaluate(() => (window as unknown as HarnessWindow).__ewaHarness!.error)).toBeNull();
    const r = await page.evaluate((ms) => (window as unknown as HarnessWindow).__ewaHarness!.handover('mire_route', { preload: false, approachMs: ms }), approachMs);
    await test.info().attach(`handover-bike-${Math.round(leadM)}m.json`, { body: JSON.stringify(r, null, 2), contentType: 'application/json' });
    console.log(`[handover-hitch] bike ${Math.round(leadM)} m: ${JSON.stringify(r)}`);
    expect(r.zone).toBe('mire_route');
    expect(r.firstFrameMs).not.toBeNull();
    if (REFERENCE && leadM > PREPARE_EDGE_M) {
      expect(r.prepare?.done, 'the prepare finished before the rider reached the edge').toBe(true);
      expect(r.firstFrameMs!).toBeLessThanOrEqual(250);
      expect(r.framesOver33).toBe(0);
    } else {
      test.info().annotations.push({ type: 'bike approach', description: `ride ${approachMs} ms; prepare ${r.prepare?.done === true ? `done in ${r.prepare.ms} ms` : `not done after ${r.prepare?.ms ?? '?'} ms`}; first destination frame ${r.firstFrameMs} ms, load ${r.loadMs} ms, max frame ${r.maxFrameMs} ms, ${r.framesOver33} of ${r.frames} frames > 33 ms` });
    }
  });
}
