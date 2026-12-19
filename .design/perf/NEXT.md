> **Closed 2026-12-19.** Item 1 is done, item 2 was dropped (measured worse), items 3, 4 and 6 were dropped or left to
> the owner, item 5's input stall is fixed and its 200-player patch time is still open: HANDOFF "Performance round:
> smoothness", render IMPLEMENTATION-NOTES "Shadow variants compiled ahead". The rest of this file is the history.

# Smoothness round — what is left (resume from here)

Written 2026-12-10 at the end of the first performance round. Wave 1 is on `main` (`65dc7344` server room loop,
`4f7020cf` render garbage + first-sight compiles, `e5c859ec` client interpolation / pacing / sender-timeline stamps /
battle resync, `93a46340` spec + handoff; SPEC CHANGELOG entry "a smoothness round"). The details and numbers are in the
render IMPLEMENTATION-NOTES ("Per-frame garbage", "First sight"), server ("N1"), client ("Hitch round"), and HANDOFF
"Performance round: smoothness".

When every item below is done (or consciously dropped), delete the "Resume the performance round" entry from
`CLAUDE.md`, and move what is still true into HANDOFF.

## How to measure (all on this machine, an M2 Max; numbers are relative)

- **Real client, production build:** run the alt pair. Start the server with `node scripts/dev-alt.mjs server` (REST
  4100, WS 2667, database `ewa_alt`). Build the client with
  `VITE_WS_URL=ws://localhost:2667 npx vite build --minify false --outDir <scratch>/dist-prof`, then serve it with
  `EWA_API_TARGET=http://localhost:4100 npx vite preview --port 5174 --strictPort --outDir <scratch>/dist-prof`.
  Restart the preview after every rebuild, because it caches the file list.
- **Headless Chrome:** `--headless=new --remote-debugging-port=9446 --enable-unsafe-webgpu --enable-gpu
  --ignore-gpu-blocklist --enable-precise-memory-info`.
- **Accounts:**
  - `seed:progression act1|act2 <name> --password <pw>` into `ewa_alt`.
  - `perfbot` / `perfbot2` / `perfbot3` exist there (passwords in `scripts/login.mjs` / `twoplayer.mjs`).
  - The disclaimer is pre-acknowledged via `localStorage['ewa.disclaimer.v1']`.
  - The frame cap is set through `localStorage['ewa.settings']`.
- **Scripts:** in `scripts/`; run them with `node scripts/cdp.mjs .design/perf/scripts/<x>.mjs`.

  | Script | What it does |
  |---|---|
  | `login.mjs` | logs in |
  | `capture.mjs` | frame intervals, CPU per frame and alloc MB/s, idle vs walking, plus a CPU profile |
  | `analyze.mjs` | summarises a `.cpuprofile` |
  | `heap.mjs` + `heapsum.mjs` | allocation sites |
  | `pipes.mjs` | logs every pipeline / program creation and rAF gaps |
  | `versions.mjs` | render objects re-keyed per second |
  | `judder.mjs` | per-frame drawn speed under a given cap |
  | `soak.mjs` | leaks over minutes |
  | `retained.mjs` | live heap by allocation site |

  Two run standalone with `node`: `gctrace.mjs` (GC pauses from a trace) and `twoplayer.mjs` (a second isolated browser
  context watches a walking player, sender-timeline stamps vs tick stamps).
- **The first wave's hitch recorder:** in `scripts/hitch/` (`lib.mjs`, scenario scripts `s-*.mjs`). It used the second
  pair (`dev-alt.mjs server 2`: 4200 / 2767, `ewa_alt2`, client port 5175, Chrome on 9447).
- **Pitfalls:**
  - Starting the V8 profiler stalls 200–780 ms; never count that frame.
  - Other agents' Chrome instances distort timing. `harness:budget` GPU numbers taken during the round (80–117 ms per
    frame) were contention garbage; re-run `pnpm --filter @ewa/client harness:budget -- --zone mirevale` on a quiet
    machine (set `EWA_CHROME` to the macOS Chrome path and `EWA_HARNESS_BUILD_DIR` to a scratch dir).

## 1. Shadow-pass shader variants compile in their first frame (largest hitch left)

Measured by the hitch recorder in the production client:
- **A new zone's first frame:** 7 shadow-pass node builds (3–7 ms each, 28–43 ms total), 5–6 synchronous
  `createRenderPipeline` calls and 3 new program pairs make a 50–67 ms frame.
- **A daytime battle start:** 5 arena shadow variants (about 15 ms) and 1 synchronous pipeline.
- **While walking:** a level-of-detail chunk casting into the static shadow map for the first time (e.g.
  `ewa:props:65:c:lod1:c2 | ShadowMaterial`) costs 6.8 ms plus a synchronous pipeline. That is the 126 → 128 programs
  frame.

Cause: the compile plan warms the scene-pass render objects only. A shadow render object is the object × the shadow
override material (three's own, or the alpha twin in `lighting/sunShadow.ts`) × the shadow map's render context, and it
is created on the first real shadow render.

**Work in progress, saved, not applied:** `wave2-wip.patch` (`git apply .design/perf/wave2-wip.patch`; it applied cleanly
on `93a46340`). It holds:
- stand-in shadow compiles in `renderer.ts` (about 270 lines) and `sunShadow.ts`;
- `compileYield.ts`, see item 2;
- `test/shadow-compile.test.ts`.

The agent's last note: **with the patch, the crossing's shadow pipelines hit the cache, but 6 synchronous shadow node
builds remained.** Its next step was to compare the real render object's cache key with the stand-in's for the same
object to find why the node build misses (likely a key component that differs: render context, lights node, the
caster's own state copied onto the override, `receiveShadow`).

Finish it, then measure the zone first frame, a crossing, a day battle start and a walk across LOD tiers with the
recorder. Prove 0 px different with frozen A/B screenshots (TRAA and grain off, time frozen), as the render notes
describe, and keep the geometry digests identical.

## 2. three's async node builds bunch into one frame

three r186 yields with `scheduler.yield()` in Chrome during `compileAsync`. The continuations run ahead of rendering, so
4–7 build stages of 5–13 ms land in a single frame. That makes 50–70 ms frames during a zone's background compile
after boot or a crossing.

Fix idea: during render-owned background compiles, make the yield resolve after the next frame's render, or cap the
build work per frame in the compile queue. Keep foreground (loading-screen) compiles fast. The patch's `compileYield.ts`
is the agent's start on this; it is unverified.

## 3. Smaller hitches

- **Battle start handler, 13–20 ms** (`BattleController.onBattleStart`): `enterBattle` / `stage.dress` take 5–8 ms, the
  battle UI's synchronous mount through the store 7–8 ms, and the zod parse about 3 ms. It is hidden under the
  encounter wipe. Deferring the UI mount by a frame would reorder `ui.battle`, which the input-block and timeline logic
  read; only do it carefully.
- **Long single zone-build steps:**
  - a set piece's geometry (the cinder caldera, up to about 45 ms in node);
  - a static chunk merge, a canopy merge (15–25 ms).

  These are prepare slices, so they only matter near a zone edge.
- **The crossing frame:** the old zone's dispose (14–16 ms) and atlas uploads (4–8 ms) run in the same callback as the
  new zone's load, mostly under the "Travelling to…" overlay.
- **Map panel, first open:** `scrollIntoView` forces a 32 ms layout.
- **Many panel-open 33 ms frames have an idle main thread** (GPU or compositor side). There is no `backdrop-filter`.
  Untested idea: throttle the world to 30 fps while a /play panel covers most of the canvas (GPU headroom for the panel
  on weak GPUs). This is a product call.

## 4. Remaining per-frame garbage (about 4–7 MB/s, all three internals)

All of these sit in three's per-draw or per-render-call code. Fixing them means replacing three methods or a
`pnpm patch`; ask the owner first.

| Source | Garbage |
|---|---|
| `Bindings._update` (a `cacheKey += texture.id + ','` string per sampled texture per draw) | 1.1 MB/s |
| `AnimationAction._update` / `Interpolant.evaluate` (the actor and creature-rig mixers) | 0.6–1.6 MB/s |
| `RenderContexts.get` (a string key per render call, about 30 per frame) | 0.5 MB/s |
| `beginRender` / `_getRenderPassDescriptor` | 0.6 MB/s |
| `UniformsGroup` update ranges, `painterSortStable`, `updateSampler`, `_draw` | 0.1–0.5 MB/s each |

GC is healthy now: in a 70 s trace with 20 menu opens there were 18 minor GCs (max 2.4 ms) and 1 major GC (6 ms).

## 5. Server / network

- **Stalls over about 300 ms can still refuse inputs:** inputs queued behind the stall are applied before the late tick
  refills the budget, and the refill caps at 250. Refilling from elapsed time when an input is applied would remove it.
- **At N = 200, patch p99 exceeds the spec's 8 ms under load (10–60 ms).** This is Colyseus's per-view encode, so look
  at what goes in each view.
- **`PlayerState.seq` goes to every viewer.** The client now uses it for remotes (sender-timeline stamps), so keep it.

## 6. Decisions for the owner (not made)

- **The default frame cap is 60.** On a 120 Hz MacBook, "Display" (cap 0) is visibly smoother and now judder-free, but it
  costs battery. Changing the default is a product call.
- **The entry chunk is 313 KB gzip** against the 180 KB shell budget (a warning, not strict). It affects load time, not
  frame smoothness.
- **First frame takes about 4 s on the M2 Max** (SPEC 2.5 s on the reference GPU), mostly shader warm-up.
