# @ewa/render — implementation notes (part 1: host, materials, lighting, post, stats)

Binding contract: `.design/SPEC.md` §1 and §10 (plus §40.3.4, §50.2, §50.4.6). This file records every place the
code differs from the SPEC's text, why, and what three.js 0.186 actually does. Every three.js fact below was read
from `packages/render/node_modules/three` (0.186.0) and `@types/three` (0.186.0).

## Layout (SPEC §10.0.2)

| File | Owns |
|---|---|
| `src/index.ts` | public re-exports |
| `src/descriptors.ts` | plain-data types: `EffectsFlags`, `RenderCaps`, `RenderStats`, `BudgetPass/Counts`, `LightSource`, `LIGHT_BUDGET`, `LAYERS` |
| `src/renderer.ts` | §10.1 `createRenderer`, pixel-ratio policy, resize, dispose; §10.10 `createZoneView`, `createBudgetProbe` |
| `src/materials/{library,surfaces,harvest,wind,triplanar}.ts` | §10.2 (+ `graph.ts` = `buildSurfaceGraph`, `manifest.ts` = §40.3.4 types/parsing) |
| `src/lighting/{rig,sky,daycycle,fog}.ts` | §10.3 (+ `weather.ts` = §10.3.6, `color.ts` = pure sRGB helpers) |
| `src/post/{pipeline,grade}.ts` | §10.8 (+ `effects.ts` = §10.8.4 ReducedEffects helpers) |
| `src/stats.ts` | §10.10 stats record, counts, timestamps, `dumpZone`, differential pass ms |
| `src/contracts.ts` | verbatim interfaces of §10.4–§10.7/§10.9 subsystems other agents implement |
| `src/defaults.ts` | placeholder implementations of those contracts (replacement point: `DEFAULT_SUBSYSTEMS` in `renderer.ts`) |
| `src/env.ts` | `isDevBuild()` (`import.meta.env.DEV`, default dev) |

`src/surfaces/**` belongs to the material-bake work. `materials/surfaces.ts` re-exports its canonical `SURFACES`
table (leaf files only, not `surfaces/index.ts`, which builds every bake recipe at module load) so the baked
textures and the runtime graph cannot disagree.

## three.js 0.186 corrections vs the SPEC text

| # | SPEC says | Installed code says | What the code does |
|---|---|---|---|
| C1 | `trackTimestamp` is missing from `@types/three` `WebGPUBackendParameters`; pass it through a typed cast (§10.1.2 step 1, §50.2.3) | It is declared (`src/renderers/webgpu/WebGPUBackend.d.ts` line 11) | Passed without a cast |
| C2 | `pipeline.dispose()` "also disposes the display nodes' render targets" (§10.1.5) | `RenderPipeline.dispose()` only disposes its quad material | `PostStack` walks the graph and disposes every node that renders into its own targets (GTAO/TRAA/Bloom/DOF/SMAA, and the `RTTNode`s that `traa()`/`dof()`/`chromaticAberration()` create via `convertToTexture`), plus the scene pass |
| C3 | `cameraProjectionMatrixInverse` / `cameraWorldMatrix` in the DOF plane reconstruction (§10.8.2) | Inside a post graph these resolve to the fullscreen `QuadMesh`'s camera | `uniform(camera.projectionMatrixInverse)` / `uniform(camera.matrixWorld)` (the GTAONode pattern) |
| C4 | `triplanarTexture(texture(set.albedo), …)` (§10.2.4) | `triplanarTextures` reads `textureXNode.value` at build time and creates fresh `texture(value, uv)` nodes, so a later map re-point does not reach the samples | `materials/triplanar.ts` samples `texture(baseNode, uv)`, which clones with `referenceNode = baseNode` and follows `baseNode.value` |
| C5 | `m.colorNode = mix(…)` is a vec3 (§10.2.4) | Alpha test reads `diffuseColor.a`; `Renderer._getShadowNodes` multiplies the shadow alpha by `colorNode.a` | `colorNode = vec4(rgb, alb.a)` |
| C6 | Level-2 normal `mix(normalMap(…), normalGeometry, h)` | `normalMap()` returns a VIEW-space normal (`TBNViewMatrix.mul(n)`); `normalGeometry` is the object-space attribute | `mix(normalMap(…), normalView, h).normalize()`; `normalView` inside the NORMAL sub-build is the geometry normal (face normal on unwelded meshes) |
| C7 | `windDisplace = Fn(([p, amp, freq, stiffUv], u) => …)` (§10.2.5) | A TSL `Fn` callback's second argument is the `NodeBuilder` | Plain graph factory closing over the shared uniforms; `stiffnessFromUv` resolved at build time |
| C8 | `csm.updateFrustums()` on resize (§10.1.3, §10.3.1) | `CSMShadowNode.updateFrustums()` dereferences `this.camera`, which is only set on the node's first build (`setup → _init(builder)`) | `LightRig.updateFrustums()` is a no-op until the first render |
| C9 | `renderer.setAnimationLoop` is not used; the client owns the loop (§10.1.2) | `Renderer.init()` always starts `Animation` (an internal rAF loop that does `info.reset()` + `nodeFrame.update()` per display frame) | Kept (it is how `info.autoReset` works); frame-scoped node updates run once per `frameId`, so `frame()` advances the node frame itself when called twice inside one rAF tick (warm-up, harness loops) |
| C10 | `GPUAdapterInfo.description` for `caps.adapter` | The backend does not keep the adapter; the device exposes `adapterInfo` | Reads `device.adapterInfo.description`, falling back to `vendor architecture`, else null |
| C11 | Programs: "every material graph exists (warm-compiled) before the first zone" (§10.5.9) | Programs are deduplicated by WGSL source (`Pipelines.programs.{vertex,fragment}` keyed by shader text), TSL inlines constants into that text, and the scene's light set is part of the shader (LightsNode) | Per-surface numbers are uniforms (see M1). Warm-up renders one frame through the real pipeline (MRT + shadow variants); `compileAsync` alone would compile non-MRT programs the scene pass never uses. **Open for the zone agent / leak test:** a zone's punctual lights change every lit program's source, so a zone with lights compiles its own variants on first load; `programs` returns to baseline after unload only if the zone meshes' render objects are released (render objects die on object/material `dispose`, not geometry dispose) |
| C12 | `SkyMesh` scaled 200 at the origin (§10.3.3) | SkyMesh projects to the far plane and derives the ray from `positionWorld − cameraPosition` | The visible sky is re-centred on the camera every frame (a 200 m box at the origin is exited on a 240 m route field); `SkyMesh` already sets `material.fog = false` |
| C13 | Sun toggling | Toggling a light's `visible` changes the lights set → every program's cache key | The directional light is never hidden; intensity 0 instead (same for harvest-level-2 punctuals, as the SPEC says) |
| C14 | `chromaticAberration(focused, u.chroma, null, float(1.1))` (§10.8.2) | The documented `center = null → screen centre` default is not implemented: the null reaches the layout `Fn` and the build throws (`Cannot read properties of null (reading 'build')`, seen in the browser) | Explicit `vec2(0.5, 0.5)` |
| C15 | Lighting numbers (§10.2.1, §10.3.5: "albedo 0.85 × noon sun 1.0 = 0.85", IBL ≤ 0.25, ceiling 1.10) | three r155+ lights are physically based: a directional / hemisphere light of intensity E yields ρE/π on a Lambert surface | `SPEC_LIGHT_UNIT = π`: the rig multiplies the SPEC's sun / moon / hemisphere values by π. `LightSource.intensity` ("candela-scaled three intensity") is written unchanged |
| C16 | `SkyMesh` → PMREM with `envIntensity` 0.12 … 0.85 (§10.3.3/§10.3.5) | Measured in the sandbox: SkyMesh's Preetham radiance seen by a 150° upward probe is ≈ 1.05 at noon (≈ 2.3 zenith / 5.9 horizon with a 100° view) and 0.0014 after dusk; unnormalised, IBL supplied ~2/3 of all light and the frame bloomed | `scene.environmentIntensity = envIntensity × norm`, `norm = clamp(0.3 / L, 0, 200)`: L predicted synchronously per bake from `SKY_LUMINANCE_BY_ELEVATION` (measured table) × a correction factor, refined by an async 16² probe readback (absorbs weather cloud cover and the harvested sky). Result at noon: median 0.34, p99 0.65 scene-linear; only emissive housings exceed 1.15 (bloom gap holds) |
| C17 | `renderer.info.memory.texturesSize` is the texture-memory metric (§50.2.2 cap 700 MB) | `Info._getTextureMemorySize` returns **1 byte** for every compressed texture, so KTX2 materials are invisible to it | `RenderStats.textureBytes` and the probe's `counts().texturesSize` add `materials.residentTextureBytes()` (level-data bytes of resident sets). The budget harness must use these, not raw `info` |
| C18 | `renderTargets ≤ 24`, steady state 20 (§10.10.2, §50.2.2) | Measured at 1280×720 with the full graph: scene MRT 1, GTAO 1, TRAA 2 + input RTT 1, bloom 11, DOF 6 + its internal Gaussian blur 2 + input RTT 1, chroma input RTT 1, PMREM target + ping-pong 2, IBL probe 1, shadow maps 4 cascades + 1 per local caster: **34** with one spot caster (41 with the full 8) | **Open SPEC question** (not fixable here): the cap omits shadow maps, PMREM and the `convertToTexture` RTTs three's display nodes create. Also: each CSM cascade allocates a colour attachment beside its depth texture (≈ 32 MB per 2048² cascade, ≈ 128 MB for four) |
| C19 | Warm-up (§10.1.2 step 8) | The first frame compiles every pipeline synchronously on the main thread; on the dev machine (Chrome 152, Intel Gen-12, D3D12) the step-8 frame took ≈ 16 s | Kept (the SPEC wants the first zone frame to compile nothing). Follow-up option: `compileAsync` with the scene pass's render target + MRT set on the renderer, which compiles the same pipelines off the main thread |

## Deviations / interpretations (not API corrections)

| # | Where | What and why |
|---|---|---|
| M1 | §10.2.4 graph | Per-surface numbers (albedo tint, roughness, metalness, tile scale, emissive, clearcoat, wind, transmission, back tint) are per-material **uniforms**, so surfaces of the same structure share one program (C11). 83 surfaces with constants would exceed the 96-program cap. |
| M2 | §10.2.4 graph | Albedo/roughness/metalness are `map × scale + bias`: while the placeholder is bound, scale 0 / bias = SurfaceDef value (the placeholder renders as the surface's base colour — "nothing renders black"); once the baked set is bound, scale 1 / bias 0. The SPEC's `alb × color(def.albedo)` and `orm.g × def.roughness × 2` only make sense for the neutral placeholder: the bake writes absolute colour/roughness (§40.3.6), so they would double-apply. A re-point writes uniforms only; no program. |
| M3 | §10.2.4 / §40.3.2 | UV-mapped surfaces multiply `uv()` by `tileScale = 1 / manifest.metres` (default by class until the manifest arrives): builders emit UVs in metres (cards 0..1, metres 1). This is what "repeat is world-constant in the shader" requires. |
| M4 | §10.2.3 `MaterialLibrary` | Adds `ready`, `warmup()`, `describe()`, `manifest()`, `warnings()`. Materials are keyed by surface (one shared instance); texture sets by `(surface, tier)`. `preloadHero` re-points in place and releases the surface's field set. |
| M5 | §10.2.3 placeholder | If `placeholder_*.ktx2` cannot be loaded (bake not run yet), a runtime 4×4 neutral `DataTexture` set is bound (dev fallback; `describe().ktx2 === false` so the audit still fails). Missing manifest / entries / failed fetches keep the placeholder and are listed in `warnings()`. Every bound texture carries the identical sampler stamp so re-points never change `RenderObject.getMaterialCacheKey()`. |
| M6 | §10.2.4 `color` attribute | Level 2 reads `vertexColor()`; three renders white where the geometry has no `color` attribute. `paintSurfaceColor(geometry, id)` writes the SurfaceDef albedo (linear) for builders. |
| M7 | §10.2.2 features | Values without a `SurfaceDef` field live in `SURFACE_EXTRAS` (water transmission, `unmade_stone` always level 2, `stained_glass` emissive-from-albedo, leaf back-face tint). |
| M8 | §10.3.4 | The one directional light fades to 0 across the sun/moon switch (sun: elevation −4°…+2°, moon: +4°…+10°) so the direction flip at −4° does not pop shadows. |
| M9 | §10.3.5 | Fog colour and hemisphere colours blend the palette's night/noon pair by the keyframe sun intensity; the palette values other than fog (sky zenith, ground bounce) are provisional until the zone agent's `PALETTES` land (`GROVE_LIGHTING`). |
| M10 | §10.3.6 | Rain/hail sheet is one `LineSegments` of 4 000 streaks animated in the vertex stage from `windTime` (hitstop freezes it); WebGPU has no wide lines, so hail is short bright streaks instead of `pointWidth 3`. Hail also sets wetness (interpretation). |
| M11 | §10.8.2 signature | `buildPostGraph` became `planPostGraph` (pure: which stages, which numbers) + `buildPostOutput` (TSL) + `PostStack` (one `RenderPipeline`, persistent scene pass, rebuild by `outputNode` + `needsUpdate`). |
| M12 | §10.8.2 | GTAO `useTemporalFiltering` only when TRAA is in the graph (GTAONode requires it). DOF `bokehScale` is a uniform `6 × pixelRatio`. Vignette uses a `height/width` uniform (0.5625 at 16:9) instead of the literal. Grade clamps `c·gain + lift` at 0 before `pow`. |
| M13 | §10.8.4 | `coerceTimeScale`: `s = 0` is gated by `hitstop`, other `s ≠ 1` by `slowmo`; with both off (reduced) every `s ≠ 1` → 1, which is the Pillar 8 assertion. |
| M14 | §10.1.1 options | `RendererOptions` adds `materialsUrl` (default `/materials/`) and `clock` (for `frameMs`; the package never reads a wall clock itself). |
| M15 | §10.10 | `dumpZone().shadowDrawCalls` is an upper-bound estimate (visible casters × 4 cascades + per local caster its passes over casters in range); `culledChunks` is 0 until the zone agent reports it. `createBudgetProbe(renderer, zoneId)` works without a zone (sandbox); `measurePassMs` runs the §50.2.3 differential procedure. |
| M16 | §10.1 subsystems | Camera rig, battle stage, HUD, actor pool, zone loader and per-frame hooks are injected through `RendererSubsystems`; `DEFAULT_SUBSYSTEMS` wires placeholders (`BasicDioramaRig` holds the §10.7.1 pose without springs; `loadZone` rejects until §10.5 lands). |
| M17 | §10.2.4 graph | Cheap feature flags are uniforms too (wetness response, emissive / emissive-from-albedo, forced harvest, clearcoat values, card wind amplitude, card back tint), so programs exist per `surfaceStructure()` = {standard, physical, card, water} × triplanar × trunk wind: **7 structures for the 83 surfaces**. Measured: library fragment programs 27 → 8; total programs after warm-up 118 → 63. |
| M18 | §10.1.3 `resize` | A hidden / not-yet-laid-out canvas reports 0×0; `resize` ignores sizes < 1 and keeps the last valid size (a 1×1 drawing buffer otherwise renders one stretched pixel). |
| M19 | §10.3.7 fog | SPEC numbers kept (density 0.018 per m of view depth, base 0, falloff 0.35 per m). Observation for the art pass: at the 26 m default camera distance the player's feet are already 37 % fogged, which lifts and flattens the whole diorama. |
| M20 | §10.8.3 vignette | The SPEC's corner arithmetic has a slip: `smoothstep(0.35, 0.85, 0.574)` is 0.42, not 0.36, so vignette 0.22 darkens the 16:9 far corner by 9.3 %, not 8 %. The code implements the formula (the test asserts 9.3 %). |
| M21 | For the bake owner | The `plaster` recipe darkens AO toward its tile edges; with world-constant 2 m tiling on a 6 m wall this reads as a panel grid (visible in the sandbox). Probably wants per-face UVs or no edge AO. |

## Measured in the browser (sandbox, Chrome 152 WebGPU, Intel Gen-12 iGPU, 1280×720, pr 1)

- Backend `webgpu`, KTX2 target `bc7`, `timestamp-query` available, adapter `intel gen-12lp`. The baked Mirevale slice (15 surfaces) loads with no warnings: BC7 1024² hero sets with 11 mips, sRGB albedo, one NoColorSpace ORM texture on `aoMap`/`roughnessMap`/`metalnessMap`; 10 hero surfaces re-pointed in place with **no new programs**.
- Baseline after step 8: 63 programs, 32 render targets, 14 geometries. With the diorama (14 surfaces + 1 foreign stand-in, 1 shadow spot + 1 point light): 81 programs (+18 = the diorama's light-set variants, C11), 34 render targets (C18), 171 draws, 6 091 triangles, 281 MB textures (C17 corrected).
- Harvest level 0 ↔ 2 compiles nothing (programs unchanged); level 2 renders flat vertex colour, no emissive housings, punctual lights at 0, grey sky.
- `dumpZone()`: 14/15 materials with all three KTX2 maps (the 15th is the foreign stand-in), lamp housing distance 0.00 m, brazier 0.15 m (Pillar 4 ≤ 0.6).
- Noon HDR (scene pass `output`): median 0.34, p99 0.65, max 5.6 (emissive housings only above 1.15).
- CPU `frame()` ≈ 5–7 ms steady; GPU ≈ 17–31 ms (shadows and the ~30 post render passes dominate on this iGPU). The budget belongs to the RTX 3060 reference machine and the harness.

## Tests (vitest, node, no GPU): 80 tests in 7 files

`daycycle.test.ts` (keyframes, interpolation, wrap, sun/moon geometry, fade, re-bake rule) · `lighting.test.ts` (light budget, kinds, flicker, cascades, SPEC light unit, punctual lifecycle, weather, fog, sky normalisation, wetness) · `material-library.test.ts` (shared instances, RangeError, ≤ 8 structures, placeholder degradation, dedupe, stamping, hero re-point, eviction, in-flight eviction, dispose contract, MaterialBudget) · `materials-manifest.test.ts` (§40.3.4 parsing, URL planning, surface table vs §10.2.2) · `post-graph.test.ts` (real TSL graph: order by ancestry, §10.8.3 numbers, flags remove nodes, webgl2 SMAA, pass switches, tilt plane) · `renderer-policy.test.ts` (pixel-ratio policy, KTX2 target, ReducedEffects, time-scale coercion, shake refusal, rig pose, grade/vignette) · `stats-dispose.test.ts` (stats record, counts + caps, differential pass ms, PostStack / DayCycle / LightRig dispose bookkeeping).

## Sandbox

`pnpm --filter @ewa/render sandbox` → http://localhost:5180 (Vite, `packages/client/public` as public dir). `window.__ewaSandbox`: `stats()`, `counts()`, `dump()`, `plan()`, `warnings()`, `caps()`, `setTime(hours)`, `setReducedEffects(bool)`, `setHarvest(level)`, `setWeather(kind)`, `capViolations()`, `shot(name, frames?)` (renders at a forced 1280×720 and writes `sandbox/.shots/<name>.jpg` through a dev-only `POST /__shot` endpoint; works while the window is hidden and rAF is paused).

---

# Part 3: creature billboards, camera, battle stage, actors, VFX, HUD (§10.4, §10.7, §10.9)

## Layout

| File | Owns |
|---|---|
| `src/sprites/typeColors.ts` | §10.4.6 type colour table (legacy `TYPE_COLORS` verbatim), colourblind-table validation |
| `src/sprites/tables.ts` | §10.4.3/§10.4.6/§10.4.7 numbers, the 5 variant palettes as uniforms, pose keyframes, bob/hurt math (pure, node-tested) |
| `src/sprites/atlas.ts` | §10.4.1 `AtlasMap`/`AtlasSet` (verbatim), WebP decode (level 0 + 3 pipeline mips), texture sampler contract, party singles (runtime crops), the refcounted `AtlasCache` |
| `src/sprites/billboard.ts` | §10.4.2 `SpritePool` (verbatim) → `BillboardPool`, `CreatureBillboard`, the one material graph per atlas (§10.4.5), the shared contact decal (§10.4.7) |
| `src/sprites/overlayMrt.ts` | MRT outputs for decals and VFX that keep the scene's normal/velocity/mask (P4) |
| `src/camera/rig.ts` | §10.7.1 constants + §10.7.2 `CameraRig` → `DioramaRig` (spring, dead zone, eases, shots, cues, shake) |
| `src/camera/battle.ts` | §10.7.4 arena framing constants, `CAMERA_WORK` (verbatim), battle/inspector poses, battler slots |
| `src/camera/dof.ts` | §10.7.3 `TiltShiftDOF` numbers + CPU mirrors (CoC, off-plane distance) |
| `src/stage/battleStage.ts` | §10.7.5 `BattleStage` → `Stage` (arena dressing, reserved beacons, battlers, spectators, inspector) |
| `src/stage/vfx.ts` | §10.7.5 `VFX_IDS` (47) + recipes + the pooled particle system |
| `src/stage/actors.ts` | §10.7.6 `ActorPool` → `CharacterPool`, §10.7.7 procedural character fallback + the shared `'character'` material |
| `src/hud/layer.ts` | §10.9 `HudLayer` → `CanvasHudLayer`, the `HudModel` mirror (20-client.md §20.6 verbatim) |
| `src/stage/wiring.ts` | one part-3 bundle per renderer, `PART3_SUBSYSTEMS` (plugged into `DEFAULT_SUBSYSTEMS`), the per-frame hook, warm-up objects, `part3Of(renderer)` |

Renderer edits (surgical): `DEFAULT_SUBSYSTEMS` camera/stage/hud/actors/hooks/warmup come from `PART3_SUBSYSTEMS` (lazy references: `wiring.ts` imports `renderer.ts`); `FrameHook.update(dtScaled, dtReal)` and `FrameHook.onZone(handle)` (called after `loadZone` resolves; gives the stage/actors the collider); the HUD overlay renders with `outputColorSpace = workingColorSpace` (P1). `contracts.ts` re-exports the real `HudModel`.

## three.js 0.186 corrections vs the SPEC text (part 3)

| # | SPEC says | Installed code says | What the code does |
|---|---|---|---|
| P1 | HUD: `gpu.render(hudScene, ortho)` after `pipeline.render()` with `autoClear = false`; `CanvasTexture` `SRGBColorSpace` (§10.9, §10.1.4) | `Renderer.needsFrameBufferTarget` is true whenever `outputColorSpace ≠ workingColorSpace`, so a plain `render()` draws into the intermediate framebuffer target and its output pass copies that (stale) target over the canvas: the post image would be replaced | The host renders the overlay with `outputColorSpace = workingColorSpace` (what `RenderPipeline.render` does); the canvas texture carries raw sRGB bytes (`NoColorSpace`) and composites premultiplied (`CustomBlending` One / OneMinusSrcAlpha), byte-exact browser compositing |
| P2 | `texture.mipmaps = [level1, level2, level3]` (§10.4.1) | `Textures.getMipLevels` = `mipmaps.length`; `WebGPUTextureUtils.updateTexture` uploads `mipmaps[i]` to level i | `mipmaps = [l0, l1, l2, l3]`, `image = l0`, `generateMipmaps = false` (4 levels, max LOD 3) |
| P3 | `cameraYaw = atan2(camDir.x, camDir.z)`, camDir = camera forward (§10.4.4) | the SPEC's `yawRot` maps the quad's +Z face onto that direction, i.e. AWAY from the camera; `FrontSide` culls it | yaw from the direction toward the camera: `atan2(−f.x, −f.z)` |
| P4 | contact decal multiply-blended with `mask.x = 1` (§10.4.7); VFX never write `mask.y` (§10.7.5) | the pipeline's per-attachment blend state comes from the RENDERER's MRT (`renderObject.context.mrt` = the scene pass MRT: only `output` uses material blending, the rest `NoBlending`); blend modes set on a material's own `mrtNode` never reach the pipeline. A transparent decal/particle therefore OVERWRITES normal/velocity/mask; measured: a particle writing a zero normal made GTAO NaN → black squares | `overlayMrt()` writes VALID values and the materials alpha-test at 0.004 (transparent texels write nothing): particles write the view axis as normal + mask (1, 0); decals keep their own (ground-up) normal/velocity + mask (0, 0) (Q14). `MultiplyBlending` requires `premultipliedAlpha = true` on WebGPU; the decal sets `fog = false` (fog would tint the multiply factor) |
| P5 | billboard `side = FrontSide` (§10.4.5) | the shadow pass renders `_shadowSide[FrontSide] = BackSide`: a camera-facing card casts NO shadow when the sun is on the camera's side | `shadowSide = DoubleSide` |
| P6 | `typeColor: Color` read as `userData('typeColor', 'vec3')` | a `'vec3'` uniform reads `.x/.y/.z`; a `Color` has `.r/.g/.b` | `userData('typeColor', 'color')` |
| P7 | (the billboard graph does not mention `map`) | `Renderer._getShadowNodes` multiplies the shadow alpha by `material.map.a` sampled at the RAW quad uv (the whole atlas) | `material.map` stays null; the albedo is published as `material.userData.ewaAlbedo`. **For the orchestrator:** `stats.ts` `dumpZone` reads `m.map` for `sprites[]`; one line (`(m.userData?.ewaAlbedo ?? m.map)`) makes `sprites.nearest` see the atlas albedo (not changed: not a part-3 file) |
| P8 | VFX: "a pooled `Points` cloud … `PointsNodeMaterial`" (§10.7.5) | a `Points` object rasterises 1-px points on WebGPU; sized particles go through `PointsNodeMaterial.setupVertexSprite`, i.e. an instanced `Sprite` (`sprite.count`) | one instanced `Sprite` (count 4096 = 8 emitters × 512) with the one shared additive `PointsNodeMaterial`; the Sprite quad geometry is three's module-level shared one (never disposed) |
| P9 | the card is turned by `positionNode` | `positionNode` does not rotate `normalLocal`; the normal map would light an unturned card | `positionNode` assigns `normalLocal`/`tangentLocal` (the `SkinningNode` pattern); the shared quad carries a tangent attribute |
| P10 | "2 shadow-casting beacons … reserved slots" | toggling a light's visibility (or parenting it under an invisible group) changes the light set → every lit program recompiles (C13) | the two `SpotLight`s live under the always-visible stage root from `createRenderer` on (warm-up light set), intensity 0 and `shadow.autoUpdate = false` while undressed |

## Deviations / interpretations (part 3)

| # | Where | What and why |
|---|---|---|
| Q1 | §10.4.4 facing | The card also **leans back** toward the camera about its foot line by `0.5 × camera pitch-down` (uniform `cameraLean`, written with `cameraYaw`, read by the same `positionNode`, so shadows match). A strictly vertical card seen from the −52° diorama camera is foreshortened to cos 52° = 0.62 of its height and reads as a squat card. With the lean the apparent height is cos 26° = 0.90 (battle camera 0.97, inspector ≈ 1). |
| Q2 | §10.4.5 shimmer | driven by a pool clock advanced by `dt × timeScale` (hitstop freezes it), not `time`. |
| Q3 | §10.4.5 dissolve | the hole mask is folded into the alpha (`select(hash < dissolve, 0, a.a)`), so `maskShadowNode` punches the same holes in the shadow. |
| Q4 | §10.4.2 `CreatureBillboard` | extras: `setPoseAxis` (lunge direction), `setGroundNormal` (decal on the terrain normal), `topWorld`/`feet` (HUD/VFX anchors), `bound`. The pool drives `update(dt)` for every live billboard (host step 3). A billboard acquired before its atlas is bound stays hidden and is re-pointed when the bind lands. |
| Q5 | §10.7.4 arena axis | "perpendicular to the diorama heading" contradicts "the player's battler is the nearer one" and the +12° anti-eclipse yaw; the battler line runs along the heading's view direction (player side 0 near, back sprite). |
| Q6 | §10.7.2 `CameraRig` | extras: `setFocus` (sandbox/harness), `setCueTarget` (the stage tells the rig where attacker/defender/ko/throw are), `inspect(aim, ms)` (the §10.7.5 4 m inspector pose, pitch −18° so the background is ground, not fogged sky). `cue(kind, ms)`: `ms > 0` is the shot length (hold = ms − ease-in), else the row's `hold`. A `ko` cue's slow-mo is gated by `effects.slowmo` and restored after its ms (real time). |
| Q7 | §10.7.5 `BattleStage` | extras: `setAccentType` (zone `accentType`; default from the battle terrain), `setGround`, `undressSpectator(x, z)`; `undress(ms)` removes the main arena if dressed, else the spectator arenas. Spectator arenas get ring + beacon housings but no lights (only 2 reserved slots exist). Spectators are procedural characters from the actor pool. The arena rises from / sinks into the ground over 450 ms instead of fading (opaque library materials cannot fade). `setBattler` keeps the billboard when the same creature arrives in a fresh descriptor object (variant/alpha re-applied as uniforms). |
| Q8 | §10.7.5 VFX lights | none: a light appearing mid-battle recompiles every lit program (C13); impacts pulse the reserved beacons instead. |
| Q9 | §10.7.7 characters | the look GLBs are not shipped: every look is a deterministic procedural figure (one merged geometry, six flat vertex colours, 7-bone rigid skin, one draw, `castShadow`), animated by procedural bone rotation (idle/walk/run blend, wave/happy emotes). The shared `'character'` material is built in `stage/actors.ts` (the library has no `'character'` class). `AnimationMixer` + GLB loading is the follow-up when `models.manifest.json` lands. |
| Q10 | §10.7.6 emotes / nameplates | drawn by the HUD (§10.9: nameplates are HUD; the HUD canvas is the package's only `CanvasTexture`), anchored 1.95 m above the feet; `screenPositions(out)` writes head anchors in pool-slot order (NaN when behind the camera). |
| Q11 | §10.9 HUD | the HUD clock advances by frame dt (no wall clock); chat lines fade from 6 s to 8 s after arrival; HP bars tween over 500 ms at 30 Hz toward the model's `hp`; party thumbs are drawn as initials (thumbnail WebPs are the client's). |
| Q12 | §10.7.3 CoC arithmetic | SPEC: `smoothstep(0, 6, 2.90) = 0.518 → 3.1 px`; the formula gives **0.475 → 2.85 px at pr 1** (4.44 px, not 4.1, at 4 m). The Pillar 1 "≥ 3 px at 1440p" holds from pixel ratio 1.06 up (4.3 px at pr 1.5). Open SPEC question (the numbers are part 1's `POST_PARAMS`, unchanged). |
| Q13 | light budget | the 2 beacons are counted by `RenderStats.shadowLights` (scene-wide) but not by `LightRig.createPunctuals`' budget assert (they are not rig handles): zone specs must stay ≤ 6 shadow casters for the total to hold ≤ 8. |
| Q14 | §10.4.7 decal mask | the decal writes mask (0, 0), not (1, 0): it covers GROUND pixels, and excluding them from GTAO removed the ground's own contact occlusion inside the decal disc, which read as a light halo around every creature's feet (seen in the sandbox). The creature card itself keeps mask.x = 1. |
| Q15 | §10.7.5 beacons | placed as key lights on the audience (camera) side, ±40° off the view axis at r 4.7 m, 2.3 m high, spot 0.8 rad, aimed at the ring centre; the light colour is the accent mixed 55 % toward white (the housing glows the pure accent). Lateral beacons only grazed the cards: at dusk the player's back-view battler read as a silhouette. |
| Q16 | §10.9 regional redraw | region boxes are inflated by the glyph outline + panel stroke so every painted pixel lies inside its region's box (clears never erase a neighbour's pixels), the clip is restored in a `finally`, and every region draw starts at `globalAlpha 1`. `hud-coverage.test.ts` proves it with a clip-aware coverage canvas. |

## Measured in the browser (sandbox `?demo=lineup` / `?demo=battle`, real `creatures.manifest.json`, Chrome WebGPU, Intel Gen-12, 1280×720 shots)

- 5 mire_route atlases (10 species) bind in 0.85 s warm (7 s cold), 167 MB GPU (3 maps × 4 levels each). Billboards render lit through the derived normal map, with hard texels under magnification (inspector, 4 m), contact decal + real alpha shadows (castShadow on/off changes the ground under the foe by ≈ 0.9 % of a 300×150 crop at 08:30 / 12:00 / 16:30), DOF-sharp over a blurred background.
- Pillar 5: mean luminance over a battler's interior noon vs dusk (18:54): −93 % (player's back view), −70 % (foe) ≫ 12 %.
- Arena: rises out of the ground, beacons light the ring; HUD bars follow the battlers; VFX render as pooled pixel particles (after P4 fix) with the crit white flash on the target; `impact_super`/`impact_crit` cards toned down so the target stays readable.
- Whole scene after the lineup + walkers: 231 draws, 102 programs, 34 render targets (part 1's C18), ~11 ms GPU.

## Open items for the orchestrator (not part-3 files, not changed)

1. `stats.ts` `dumpZone` reads `m.map` for `sprites[]`; billboards publish `userData.ewaAlbedo` (P7). One line: `const map = (m.userData?.ewaAlbedo ?? m.map)`.
2. `post/pipeline.ts` DOF composite `mix(blurred, bloomed, mask.y)` smears the sharp sprite's colour into the blurred pixels around it — a soft coloured halo around every sharp billboard off the focal plane (sandbox: gone with the DOF pass off). Suggested: feed `planeDist.negate().mul(oneMinus(maskT.y))` as the DOF `viewZNode`, so sharp pixels have CoC 0 and contribute nothing to the far field.
3. Sprite pipeline: emissive masks flag large bright body regions (mufflo 37 %, glimp 21 %, bloomsprite 17 % of opaque texels; snapling 0.3 %, mossling 0 %). With the SPEC's `1.8 × albedo` those creatures glow at night and bloom at noon.
4. Height fog (part 1, M19) washes the inspector close-up and pales sprites at noon.
5. Q12 (the Pillar 1 CoC arithmetic) and Q13 (beacons vs the rig's budget assert) are SPEC-level questions.

## Tests (part 3): 51 tests in 6 files (render total 171 in 18 files)

`camera-constants.test.ts` (§10.7.1 table, 20.49 / 16.01 m, §10.7.4 arena constants + CameraWork, §10.7.3 DOF numbers vs post, the no-stray-literal grep over `camera/*.ts`) · `camera-rig.test.ts` (heading/zoom eases, dead zone + critically damped spring, pushIn/release timing and battle pose within 40 u, input lock, cues incl. gated slow-mo, Pillar 8: 600 reduced frames with zero shake and bit-identical orientation) · `sprites.test.ts` (variant palettes, type colours, dims/anchoring, bob/hurt/poses, atlas chain + sampler contract, singles, cache refcount/dispose, pool: one material per atlas, userData writes, pending re-point, poses via update, cameraYaw toward the camera, colourblind re-colour) · `hud.test.ts` (field set, dirty regions, one upload per draw, 600 idle frames = 0 uploads and 0 context calls, ≥ 1 px anchor rule, HP tween at 30 Hz, chat fade, ≥ 14 px text + tabular digits, overlay blend/colour space, resize) · `hud-coverage.test.ts` (Q16) · `stage.test.ts` (47 VFX ids + recipes, fixed-capacity deterministic pool, dress/undress bookkeeping with the reserved light set unchanged and nothing shared disposed, spectator arenas, syncFrom, actor pool).

## Sandbox (part 3)

`?demo=lineup` (10 mire_route creatures, variants + one alpha, walkers with nameplates/emote, HUD) and `?demo=battle` (arena dressed on the part-1 diorama at `?ax=&az=`, two battlers, scripted turns with VFX / HP / cues; `&auto=0` for manual control). `window.__ewaSandbox.part3` = `{ bundle, species, manifest, tsl, three, … }`; lineup adds `facing(side)`, `pose(i, pose)`, `inspect(i | null)`; battle adds `turn(n)`, `loop()`, `battlers()`.

---

# Part 2: zone builder, biome generators, terrain = collision, scatter / LOD, disposal (§10.5, §10.6)

Binding contract: `.design/SPEC.md` §10.5, §10.6, §20.4.4, §50.2.2, §50.4.6 (plus §1 pillars, §3.1 extents, §3.11 heightfield).

## Layout

| File | Owns |
|---|---|
| `src/zone/prng.ts` | §10.5.2 `Prng` — core's sfc32 copied (splitmix32 seed, 12 warm-up draws), `fork(label)`; `hash2` / `valueNoise` / `fbm2` (stream-free noise for scatter and splat) |
| `src/zone/types.ts` | pure descriptor types: `Palette` (§10.5.3 + 3 fields), `GeoLod` / `PropGeo` / `BiomeGenerators` (§10.5.4 verbatim) |
| `src/zone/palettes.ts` | §10.5.3 `PALETTES` (21 ids = every `ZoneDef.palette`; the two grove rows carry the SPEC grade verbatim), `lightingPaletteOf`, `gradeOf` |
| `src/zone/layout.ts` | §10.5.5, pure: `planLayout` (plaza / roads / corridor / tall-grass patches / clearings / set-piece / water bodies / authored points), the adapter's seeded planners `planBuildings` / `planLights` / `planProps`, door paths, the terrain splat `splatAt`, `scatterClear`, set-piece extent + light tables, biome light / roof tables |
| `src/zone/lod.ts` | §10.5.7, pure: tiers 0–40 / 40–90 / 90–160 / > 160 m with 4 m hysteresis, the 32 m chunk grid, `BUILDING_LOD_LEVELS` |
| `src/zone/geo.ts` | geometry toolkit: per-surface triangle soups (`Parts`) baked from temporary `ExtrudeGeometry` / `Shape` / raw lathes into plain `BufferGeometry` (position, normal, metre uv, albedo `color`); chamfered boxes and beams (3–5 cm), cards (optionally two-sided), the geometry digest |
| `src/zone/generators/{grove,cinder,salt,storm,marrow,vesper,forge,sky,capital,shrine,rift}.ts` | §10.5.4 the eleven sets: surfaces, building / prop styles, tree mix, densities, boundary dressing, the 21 set-pieces (grove in full) |
| `src/zone/generators/{nature,buildings,props,common,set,index,biomes}.ts` | shared builders: trees (lathed tapered trunks, 5 root lobes + curved root arms, lathed branches, card canopies with volume normals), fractured rocks, tufts, bushes, flowers, stumps, logs; `buildHouse` (walls = extruded elevations with window / door holes, bevelled; timber framing; 38° slab roofs; chimneys; lod1 / lod2); lanterns and the other five housings, fence, bridge, well, bench, planter, crate, barrel, cart, stall, sign, garden, pond bank; `BIOME_GENERATORS`, `SET_PIECE_BUILDERS`, `generatorsFor` (the verbatim §10.5.4 signatures over a set) |
| `src/zone/scatter.ts` | §10.5.7 chunks (`ChunkSet`: tier + frustum activity per 32 m cell) and zone-wide instanced fields (`ScatterField`) |
| `src/zone/split.ts` | alpha / shadow class splitting of multi-surface meshes (C20) |
| `src/zone/water.ts` | §10.5.6 water meshes per heightfield water body, `depthBelow` attribute |
| `src/zone/builder.ts` | §10.5 `loadZone` / `buildZone` → `ZoneHandle` (build order, LOD objects, static prop chunks, boundary walls, pond banks + piers, plaza curb and paving, warp rooms, scatter, lights, digest, §10.5.9 dispose) |
| `src/zone/system.ts` | the renderer subsystem: `ZoneSystem` = `ZoneLoader` + frame hook (per-frame chunk tiers / activity, building LODs against the main camera; palette → lighting + grade) |
| `src/terrain/field.ts` | pure heightfield sampling (content's arithmetic statement for statement), playable bounds, water bodies |
| `src/terrain/collider.ts` | §10.6.1 `TerrainCollider` (+ blockers), §10.6.2 `MOVER`, `resolveMove` (+ allocation-free `resolveMoveInto`) |
| `src/terrain/mesh.ts` | terrain chunks from the collider's heights (iso-line layer clipping) and the skirt beyond the field |
| `packages/client/src/scene/zoneSpecFor.ts` | §20.4.4 the content → render adapter |

## three.js 0.186 facts found in part 2

| # | Where | What the installed code does | What the code does about it |
|---|---|---|---|
| C20 | shadow pass (`Renderer.renderObject`) | Every shadow map is rendered with ONE override material per light shadow; each object's `alphaTest` is copied onto it and `Material.alphaTest` bumps `version` whenever it crosses 0, after which every following render object recomputes its full cache key. Interleaving alpha-tested cards with solids made Mirevale cost **185 ms CPU per frame** (8 ms without the alternation, measured by forcing `alphaTest` on every solid). | `zone/split.ts`: meshes mixing solid and card surfaces are split into meshes over geometry views (shared attributes, disjoint groups); cards get `renderOrder 1` so each sorted render list flips once. Non-casting surfaces (glass, emissive, water — `SurfaceDef.castShadow`) are split into a `castShadow = false` mesh too. **For the sprite / stage owner:** billboards are alpha-tested — keep them in a renderOrder ≥ 1 band or they reintroduce the alternation. |
| C21 | `nodes/accessors/Instance.js` | An `InstancedMesh` with ≤ 1024 instances keeps its matrices in a uniform array whose WGSL name carries a per-build uniform id (`NodeBuffer_<id>`), so every such mesh compiles its OWN vertex program (Mirevale with per-chunk meshes: 175 → 271 programs, climbing as chunks came into view). Above 1024 it uses an instanced attribute (count- and identity-free); the storage path is named the same way. | One `InstancedMesh` per (kind, tier, class) for the whole zone, capacity ≥ 1025 (`ScatterField`); the chunk / tier logic writes the active chunks' slices into the preallocated tier buffers when the chunk set changes (partial upload via `addUpdateRange`). Draw calls no longer scale with chunks. Tint (`instanceColor`) only on card / flower meshes: a tinted instanced mesh compiles its own fragment variant. |
| C22 | `RenderObject` lifetime | A plain `Mesh` has no `dispose()`; its render objects (and the programs they hold) are released only on the object's or the material's `dispose` event — library materials are never disposed, so zone meshes would keep their programs forever (part-1 open item under C11). | `ZoneHandle.dispose()` dispatches `{ type: 'dispose' }` on every plain mesh of the zone after disposing its geometries (and calls `InstancedMesh.dispose()`), so programs return to baseline. |
| C23 | `LOD.update` | three's renderer calls `LOD.update(camera)` in `_projectObject` for EVERY camera, shadow cameras included, so building / set-piece levels would be re-picked from the sun's position (trees and houses casting LOD2 shadows). | `autoUpdate = false`; the zone system updates the LODs once per frame against the main camera. |
| C24 | DoubleSide cards | A back face's normal is flipped, so a card with up-bent normals renders dark from behind (grass read as dark crosses). | `card(…, twoSided)`: a back-to-back twin 1 cm behind with reversed winding and the same bent normals (grass tufts, tall grass, bushes, reeds, greenery). Canopy cards stay single (their back tint is the translucency look). |
| C25 | geometry / attributes bookkeeping | Instance attributes are freed by `Geometries`' dispose listener through the FIRST render object that initialised the geometry; sub-geometries share attributes. | Every instanced mesh has its own geometry or geometry view; views are disposed with the zone; the node leak test mirrors this bookkeeping. |
| C26 | node attributes on dispose | Attributes a LATER pass binds (the velocity MRT's previous-instance-matrix buffers, three's wrapped instance colours — module-private maps) are never freed: measured **+141 attributes / 9.8 MB per Mirevale reload** in the browser. | `ZoneBuildDeps.releaseGpu`: the zone system collects the attribute lists of the zone's render objects before `dispose()` and deletes each from the renderer's attribute map afterwards (reads `renderer._objects._renderObjects` / `renderer._attributes`; a no-op for anything three already freed). After it: 3 browser reload cycles leave `geometries`, `programs`, `attributes`, `attributesSize` at the step-8 baseline exactly (below). |
| C27 | bloom input = the TRAA output (§10.8.2/§10.8.3) | C16 normalised only the IBL: the visible `SkyMesh` stays at Preetham radiance (≈ 2.3 zenith / 5.9 horizon at noon), far over the 1.15 threshold, so on medium / high the whole sky bloomed into a white haze over the scene (low has no bloom). | `POST_PARAMS.bloom.skyCap = 1.0`: pixels at the far plane (depth ≥ 0.99999: the sky) enter the bloom with rgb clamped to 1.0, under the threshold. The displayed sky is unchanged; only its bloom contribution goes. |

## Deviations / interpretations

| # | Where | What and why |
|---|---|---|
| Z1 | §10.5.7 per-(kind, chunk, tier) `InstancedMesh` | Replaced by zone-wide tier fields (C21). The 32 m chunks, their per-frame tier with 4 m hysteresis and "nothing allocated on a tier switch" are kept; a switch copies instance slices into preallocated buffers. Chunks outside the camera frustum (padded 16 m for shadow reach) contribute no instances and their static prop meshes are hidden. |
| Z2 | §10.5.7 impostors | The > 160 m tier is two crossed canopy cards per tree kind (library card material), not a 16-view render-target atlas: the render targets are already over the §50.2.2 cap (part-1 C18) and the default view never reaches 160 m (§10.5.7's own geometry note). Rocks use their lod2; small kinds are not drawn beyond 90 m. |
| Z3 | §10.5.4 generators return | Generators return plain `BufferGeometry` built from arrays (Pillar 3 audit-safe); `ExtrudeGeometry` / `LatheGeometry`-style lathes are temporaries baked in. Trunks are raw-array lathes (metre UVs, radial root-lobe modulation) rather than `LatheGeometry`. `makeHouse` takes an optional `drop` (terrain fall under the footprint) so the plinth reaches the ground; `makeSetPiece` builders receive a `ground(lx, lz)` function. |
| Z4 | §10.5.4 walls | "ExtrudeGeometry of the footprint Shape with holes" would cut vertical shafts; walls are extruded **elevations** (one per wall, 0.3 m thick) with the door / windows as holes, bevel 4 cm (chamfer round every opening), panes 0.12–0.14 m behind the face. |
| Z5 | terrain splat (§10.5.5 "color attribute: R path, G dirt, B moss") | The library has one material per surface, so the splat is geometric: triangles are clipped on the zero lines of signed layer fields (plaza > path > detail > ground) into per-layer groups of one indexed chunk geometry. `color` holds the layer albedo (the harvest level-2 colour), not the weights. Plaza stones use UV scale 0.62 (1.6× the baked stone size — legible at 26 m). |
| Z6 | heightfield footprints (§3.11) | Content marks margin, slope and water unwalkable but not building / prop footprints. `TerrainCollider` keeps `walkable()` byte-identical to content and adds **blockers** (buildings, trunks, big rocks, posts, well, stalls, benches, gardens, the heart-tree ring); `resolveMove` tests `passable = walkable && !blocked`, so client prediction is stricter than the server, never looser. **Blocker for content / server:** the server lets players walk through houses until content encodes footprints. |
| Z7 | `ZoneSpec.warps` (Marker has no destination) | The adapter emits the door marker plus an arrival marker `${id}:to` at (toX, toZ); the builder pairs them, puts a hut / hall whose door is the marker and a roofless room at the arrival point. |
| Z8 | `ZoneDef.signature` vs `SetPieceId` | Content's signature strings are story names ('grove_stone', …); the adapter maps each zone to its SPEC `SetPieceId` by ZONE_ORDER slot (`SET_PIECE_BY_ZONE`). Towns put the set-piece at the plaza centre, routes at the corridor midpoint, story zones at the origin. |
| Z9 | `spec.water` (one WaterSpec) | The adapter writes the largest heightfield water body; the builder renders every body of the water mask. Level = highest open-water sample + 4 cm, capped 3 cm under the lowest dry sample on the body's border, and the mesh is clipped to the mask dilated one sample — the visible shoreline is exactly where collision says water begins. |
| Z10 | gym (server door (0, −26)) | The gym is always placed with its door there; when authored points would sit inside or against the default 14 × 12 m hall it shrinks (depth ≥ 5 m, width ≥ 8 m) rather than covering them (cinderhold's tablet at (0, −34) → a 5 m-deep hall). |
| Z11 | light budget | Zones spend ≤ 1 shadow-casting light (a local caster re-renders its casters: draw calls) and ≤ 20 non-shadowing, leaving the arena's 2 beacons and headroom inside 8 / 24. Lamp posts are free-standing (housing directly above the post) so the housing is exactly at `HOUSING_LOCAL`. |
| Z12 | fog | Palettes scale the §10.3.7 density by 0.38 (`FOG_SCALE`): at 0.018 the player's feet are 37 % fogged at the default camera distance (part-1 M19) and the diorama read washed out. |
| Z13 | route patches | 4–5 of the SPEC's 3–5 tall-grass patches (semi-axes 8 × 5 m, 2.2 tufts / m²) — three read sparse on a 208 m route; route trees follow 0.045 / m² inside clumps and 0.008 elsewhere with a 9 m tree-free band along the road. |
| Z14 | windows | Most windows use a non-emissive glass (`mist_glass` in the grove); about one in three uses the biome's lit glass (`glass_warm`) — lit rooms by day, warm windows at night, without every facade blooming at noon. |

## Measured

Browser: sandbox `?zone=mirevale` / `?zone=mire_route` (real ZoneSpecs through the client adapter, baked KTX2 sets), Chrome WebGPU, Intel Gen-12 iGPU, 1280×720 shots, gameplay camera (FOV 28°, pitch −52°, 26 m). `draws` = `renderer.info.render.drawCalls` for the whole frame (beauty + 4 cascades + local shadow + ~30 post passes); `beauty` = the same with the shadow pass switched off (§10.5.8's ≤ 400 cap applies to beauty + post).

| Zone / shot | draws (total) | beauty + post | triangles | materials | programs | lights (shadow + non) | CPU `frame()` |
|---|---|---|---|---|---|---|---|
| mirevale plaza (6, 8), zoom 1, 10:00 | 247 | 89 | 348 k | 18 | 107 | 1 + 17 (+ 2 part-3 arena beacons) | 8–10 ms |
| mire_route spawn (−92, 0) | 153 | 83 | 537 k | 13 | 107 | 1 + 9 | 6–9 ms |
| mire_route boardwalk (0, 2), zoom 1 / 2 | 182 | 85 | 420 k | 13 | 107 | 1 + 9 | 6 / 11 ms |
| mire_route pond (−30, −20) | 165 | 73 | 531 k | 13 | 107 | 1 + 9 | 6 ms |

- Before C20 / C21 the same Mirevale view cost 517 draws, 175 → 271 programs and 185 ms CPU per frame.
- Node build times (all 21 zones, `buildZone`, no GPU): towns 0.4–0.85 s, routes 0.45–0.65 s, story 0.28–0.37 s; triangles built (all tiers, whole field + skirt): towns ≈ 250 k, routes ≈ 520 k, story ≈ 370 k; ≤ 18 materials in every zone.
- **Open (not fixable in zone files):** `programs` 107 > the §50.2.2 cap 96. The step-8 baseline is already 79 (part 1: 63, part 3 added 16); a zone adds 28, most of them the light-set variants of every lit structure (C11: the zone's punctual lights are part of each program's source). Options for the orchestrator: fewer punctual lights per zone (each distinct count recompiles), or warm-compiling with a representative light set.
- `renderTargets` 34 (part-1 C18, unchanged by zones: no impostor targets, Z2).
- **Leak, real GPU** (`__ewaSandbox.leakCycle(3)` on Mirevale, stage wiring present): after every unload `geometries`, `programs`, `attributes`, `attributesSize` equal the step-8 baseline exactly (±0); `textures` and `renderTargets` sit at +1 / +1 on every cycle — constant, not growing, and not zone-owned (the zone creates no texture or target; a lazily-created host/stage target allocated after the baseline capture). **Open for `leak.spec.ts`:** capture the baseline after one frame, or find that target (part 1 / part 3).
- Light budget with part 3: the stage's two arena beacons are shadow casters from startup; zones spend ≤ 1 (cap 8 − 2 = 6 asserted in the adapter test) and ≤ 20 non-shadowing.

## Tests (part 2): 29 tests in 5 files + the adapter's 4

`prng.test.ts` (core constant 546, draw-for-draw equality with core `createRng`, labelled forks) · `collider.test.ts` (10 000 points vs content `sampleHeight`/`isWalkable`/`isWater` on the committed mirevale field, normals, bounds, `MOVER.capsuleRadius === MOVEMENT.radius`, `resolveMove` never unwalkable over 10 000 displacements on mirevale and mire_route, slide / escape, water bodies) · `zone-layout.test.ts` (layout / lod / palettes pure, tiers + hysteresis, chunk grid, town ring + gym door + shop/healer flank, route corridor / patches / clearings, splat, set-piece tables, 21 palettes) · `zone-dispose.test.ts` (dispose-contract: idempotent, root removed, every geometry / InstancedMesh disposed, dispose events on plain meshes, lights released, `evictExcept([])`, zero Material/Texture `dispose` calls from the builder; only `BufferGeometry` and library materials, ≤ 32 on the slice; leak: 100 load/unload cycles with a mock GPU mirroring three's bookkeeping return geometries / attributes / textures / programs / render objects to baseline exactly with identical digests; mirevale and mire_route twice each) · `packages/client/test/zoneSpecFor.test.ts` (21 zones × 3 harvest states deterministic + snapshot, table mapping, gym door, authored points clear, light budget, water spec). Helpers in `test/zone-helpers.ts` (mock library / mock GPU / synthetic and real slice specs — render tests may not import the client package).

## Sandbox (part 2)

`?zone=<ZoneId>` loads the real zone through `@ewa/client-adapter` (vite alias to `packages/client/src/scene/zoneSpecFor.ts`, plus `@ewa/content` / `@ewa/core` / `@ewa/render` aliases) and `renderer.loadZone`; optional `&x=&z=` focus, `&h=` heading, `&zoom=`, `&t=` hours, `&harvest=`. `window.__ewaSandbox` adds `goto(x, z, heading?, zoom?)`, `zone()`, `baseline()`, `beautyDraws()` (frame with shadows off → beauty + post count), `leakCycle(n)` (dispose / render / diff `renderer.info.memory` against the step-8 baseline / reload); `shot()` now always renders at 1280×720.

---

# Part 4 — hardening (2026-09-25)

Scope: the amended SPEC §10 / §50.2 (2026-09-25: render targets ≤ 41, programs ≤ 128, fog 0.0068, × π light units,
billboard yaw + half-pitch lean, DOF arithmetic) and the findings / recommendations of
`.design/audits/spec-verification.md` that land in `@ewa/render`. The SPEC is not edited here; where a SPEC number or
sentence should change, the proposed CHANGELOG entry text is given at the end of this part.

Measurement setup (every browser number below): the render sandbox (`EWA_SANDBOX_NO_HMR=1 pnpm --filter @ewa/render
sandbox`, port 5180 — HMR off so saving a file never reloads a page mid-measurement), headless Chrome 153 over CDP
(`--headless=new --enable-unsafe-webgpu --enable-gpu --ignore-gpu-blocklist --disable-gpu-shader-disk-cache`, a fresh
profile per run, so every run compiles cold), dev machine Intel Gen-12 iGPU (D3D12), 1280×720 canvas, pixel ratio 1,
`?zone=mirevale&x=6&z=8&t=10` unless stated. `__ewaSandbox.timing()` (new) records `createRenderer` (incl. the step-8
warm-up frame and a GPU-queue drain), `loadZone`, and the first zone frame (CPU time of `frame()` and time until
`device.queue.onSubmittedWorkDone()`), with `programs` at each step.

## H1 — caps (task 1)

`stats.ts` `COUNT_CAPS` and `tools/asset-audit/src/caps.ts` `COUNT_CAPS` carry the amended §50.2.2 values:
`renderTargets 41`, `programs 128` (was 24 / 96). Both test files pin the literals; the render test also asserts the
measured slice numbers (34 render targets, 107 programs) raise no violation and 41 / 128 are inclusive. The sandbox's
`capViolations()` no longer flags every zone (M3 smoke note). The asset-audit README table follows.

## H2 — `dumpZone()` completeness (task 2)

`ZoneDump` gains the fields §40.5.2 says "the dump gains" (render's type = §10.10.1 verbatim + these; the asset-audit
mirror already had them as optional fields, so only its comments, README and the drift test's key lists changed):

| Field | Source |
|---|---|
| `materials[].side` | `Material.side` (0 Front, 1 Back, 2 Double) |
| `geometries[].sharedBy` | meshes under the root drawing the geometry |
| `geometries[].kind` / `.tier` | `InstancedMesh.userData.ewaScatterKind / ewaScatterTier`, written by `ScatterField` (null / absent for non-scatter). A geometry drawn at two tiers (rock_a's lod2 doubles as its impostor) gets one row per tier |
| `geometries[].instancedMesh` | `isInstancedMesh` (the verbatim `instanced` is 1 for a plain mesh too) |
| `lightSources[]` `{ id, lightDistance }` | the housing → light direction of Pillar 4 (§50.4.6 "both directions"): every **tagged** housing and the distance from its glowing part to the nearest light (+∞ → JSON null) |

- **Tagging.** The zone builder tags every generated housing with the world AABB of its emissive-class triangles at
  lod0 (`root.userData.ewaHousings`, `HousingTag`), computed from the real housing geometry at its real placement —
  not from the light position — so a generator whose glass drifts from `HOUSING_LOCAL` shows up. A mesh whose
  material has `userData.lightSource === true` (the arena beacon housings) is tagged whole.
- **Light → housing got tighter.** `housingDistance` used the bounding box of every mesh with an emissive material;
  static props are merged per 32 m chunk, so a lamp's "housing" was the whole chunk box (any light inside a chunk
  with one emissive triangle read 0). Now the emissive groups of each mesh are split into connected glowing parts
  (triangles sharing a 25 cm grid cell, union-find) and the distance is to the nearest part (or tagged housing).
- **Billboards.** `sprites[]` and the billboard material row read `userData.ewaAlbedo ?? map` (part-3 note P7), so
  `sprites.nearest` sees the atlas albedo (magFilter 1003, anisotropy 1) and `maps.albedo` is true.
- **Measured on the built slice zones** (`test/zone-dump.test.ts`, mock library, real specs): mirevale 18 lights /
  15 tagged housings, mire_route 10 / 8 (the rest are set-piece `mesh` housings, measured by direction 1 only); worst
  light → glowing-part distance 0.00 m and worst housing → light 0.00 m in both (the light sits inside its glass);
  sides {0, 2} only (no BackSide under a zone root). Moving one tag 5 m makes its `lightDistance` > 4 (test).
- **Finding for the audit (not changed here):** `scatter.instanced` requires lod0/lod1/lod2 + impostor for every
  scatter kind. The dump now shows the implemented tier sets: trees and rock_a {0, 1, 2, 3}; rock_b, bush, stump,
  log {0, 1, 2}; flower_patch, grass_tuft, tall_grass {0, 1} — the part-2 Z2 design (small kinds are not drawn
  beyond 90 m, only trees get impostor cards). The rule will therefore fail every real dump; proposed CHANGELOG
  entry P4-C1 below (accept "not drawn at that tier" for non-tree kinds).

## H3 — DOF halo around sharp billboards (task 3, R4)

`buildPostOutput` feeds the DOF `viewZNode = −d · (1 − mask.y)` instead of `−d` (`post/pipeline.ts`), so the circle
of confusion is 0 wherever a sharp billboard or the player character writes `mask.y = 1`; the composite
`mix(blurred, bloomed, mask.y)` is unchanged. Why this removes the halo (read in `DepthOfFieldNode.js`): the near
field's CoC is Gaussian-blurred (`_CoCBlurNode`) and the blur16 pass is a max filter over blur64 taps, so a sharp
sprite off the tilted plane spread its own CoC (and, through the max pass, its colour) into the in-focus ground
around it. With its CoC at 0 the sprite adds no near/far weight of its own. What remains by construction: an
out-of-focus background pixel next to a sprite still gathers the sprite's colour within its own CoC radius (a gather
DOF without per-tap depth weighting; three's node has none). That is much weaker and only happens where the
background is already blurred. `PostBuildOptions.dofMaskedCoC` (default true) keeps the part-1 graph available for
A/B (`__ewaSandbox.setDofMaskedCoC(false)`). Test: `post-graph.test.ts` walks the real TSL graph. Through its
`VarNode`, the DOF's `viewZNode` is a `*` whose left operand contains the depth texture and not the mask, and whose
right operand contains the mask texture and not the depth. With the option off, the mask is absent.

## H4 — shader pre-compilation (task 4, R6; coordinator item 4)

`renderer.loadZone` now resolves only after `precompile('zone', …)` has compiled the zone root and the kept step-8
warm-up group against the zone's light set; `createRenderer` step 8 pre-compiles the warm-up group before its warm-up
frame. Both go through `gpu.compileAsync` (`createRenderPipelineAsync` plus a yield per object), as
`COMPILE_CONCURRENCY = 4` concurrent calls. Progress: `RendererOptions.onCompileProgress({ phase: 'boot' | 'zone', zone,
loaded, total, done, ms })` for the client's BootScreen (the client still has to wire it; not a render file).
`RendererOptions.precompile: false` restores the old path (A/B only).

These three 0.186 facts each made the pre-compiled programs differ from the ones the first frame used. They were
measured by diffing `renderer._pipelines.programs` before and after the first zone frame (`__ewaSandbox.newPrograms()`):

| # | Fact (node_modules) | Symptom before the fix | Fix |
|---|---|---|---|
| a | `compileAsync` captures the render context in its synchronous prologue, but every node build runs later in its async loop and reads `renderer.getRenderTarget()` / `getMRT()` again (`NodeMaterial.setup` → `setupOutput`, `NodeBuilder.needsPreviousData`) | with the target and MRT restored after the prologue, every async pipeline failed validation ("Color target has no corresponding fragment stage output") | the scene pass's target and MRT stay set for the whole compile; `frame()` swaps the canvas state in and out around its synchronous body (`compileHold`) |
| b | `RenderObject.getMaterialCacheKey()` includes `renderContext.id`, and `RenderContexts.get(rt, mrt, callDepth)` keys contexts by render call depth. The scene pass renders nested inside the display node that first reads its textures (depth 3 measured with the full graph: pipeline quad → DOF CoC quad → pass), while `compileAsync` asks for depth 0 | the first frame redid every node build on the CPU (profiled: 10.4 s in `NodeManager.getForRender → NodeBuilder.build`) | the prologue's `RenderContexts.get` answers with the depth the scene pass last rendered at (`PostStack.sceneCallDepth`, recorded by wrapping the pass's `updateBefore`) |
| c | TRAA calls `velocity.setProjectionMatrix(unjittered)` only during its own render; `VelocityNode.setup` emits `uniform(projectionMatrix)` when a matrix is set and `cameraProjectionMatrix` otherwise, which is different WGSL | 29 programs pre-compiled, 26 of them rebuilt by the first frame, differing only in that line | while compiling, the velocity node carries a projection matrix whenever TRAA is in the graph (re-applied after any frame that runs meanwhile) |
| d | the light set is part of every lit program; a light listed twice counts as a different set | (design) | the containers' renderable children compile from detached groups while their lights and spot targets stay in place; `LightsNode` sorts by id, so order does not matter |
| e | `ShadowNode.updateBefore` returns while `_isPreCompiling`; post quads compile on their first render | 4 vertex + 4 fragment programs are still built by the first frame | not covered (small) |

Measured on Mirevale, cold (fresh Chrome profile, `--disable-gpu-shader-disk-cache`, Intel Gen-12 iGPU):

| | before (parts 1–3) | after |
|---|---|---|
| `createRenderer` incl. step 8 + GPU drain | 43.0 s | 16.4–23.0 s (boot pre-compile 15.2–20.2 s, 88 render objects in 4 groups) |
| `loadZone` | 7.2 s | 36.6–52.9 s (zone pre-compile 40–45 s, 569 render objects, including every LOD level, far scatter tier and off-screen prop) |
| first zone frame, CPU `frame()` | 10.1 s | 0.19–0.34 s |
| first zone frame until the GPU queue drains | 48.9 s | 1.9–3.4 s |
| programs after step 8 / after `loadZone` / after the first frame | 79 / 79 / 107 | 79 / 91 / 97 |
| boot → first finished zone frame | ≈ 99 s, then ≈ 50 s of ~1 fps frames (coordinator item 4) | ≈ 68 s, with no hitch after it |

The zone compile takes longer than the old synchronous first frame's CPU part because it also compiles what that
first frame never showed (LOD 1–2, scatter tiers 1–3, off-screen chunks). The old path compiled those later, as
hitches when the camera moved. The hero-tier texture stream now waits for the compile (H5a).

## H5 — leak baseline (task 5)

Measured against the step-8 baseline with `?track=1`. The sandbox hooks `WebGPURenderer.init`, so every render target,
texture and attribute three initialises after init is recorded with its name, size and creation phase. After the
first zone frame it also records the call stack and the render object that created it. `__ewaSandbox.leaks()` lists
what is alive now that was not alive at the baseline. Test: Mirevale, unload right after load, then a full cycle
(reload, 8 s of play, unload):

| After unload vs the step-8 baseline | before | with the pre-compile, before these fixes | after |
|---|---|---|---|
| render targets | +1 | 0 | **0** |
| textures | +1 … +2 | +21 | **0** |
| attributes / bytes | 0 | +5 / 192 B | **0 / 0** |
| programs, geometries | 0 | 0 | **0 / 0** |

After the fixes, both the immediate unload and the full cycle measure exactly 0 in every counter, with an empty
`leaks()` list. The Part 2 **+1 render target** was never alive in any tracked list: it was created by the first
frames after step 8, before the old tracker was installed. Step 8 now renders one frame before its pre-compile and
warm-up frame, so the target exists at the baseline (measured 0 ever since). The node leak test (`zone-dispose.test.ts`,
100 cycles with the mock GPU) asserts the exact baseline as before, plus the hero gate (H5a).

- **H5a (+21 textures): the hero stream during the compile.** `loadZone` started `preloadHero` at once. Hero sets
  bound mid-compile disposed the field sets while the compile was still building bindings from states made before
  the re-point, and those builds re-initialised the disposed field textures on the GPU. Fix: `ZoneBuildDeps.heroGate`.
  The renderer opens the hero stream after the pre-compile, and never for a zone that was disposed meanwhile.
- **H5b (+5 attributes / 192 B): the warm-up quad.** `warmUp` disposed the quad geometry but kept its meshes, so the
  zone pre-compile of the warm group re-uploaded the disposed geometry and nothing freed it again. The quad now stays
  alive with the warm meshes (it is part of the baseline) and is disposed in `dispose()`.
- **H5c (three 0.186, general): stale sampled textures in cached node-builder states.** `NodeBuilderState.createBindings()`
  clones every `NodeSampledTexture` with the `texture` captured when the state was built, and
  `Bindings._createBindings` calls `textures.updateTexture(binding.texture)` before `binding.update()` refreshes it
  from its node. So any render object created after a material re-point (a LOD or scatter tier appearing, a
  shadow-pass object) re-initialises the replaced, already disposed texture, and nothing disposes it again. The last
  +1 was exactly this. The tracker named it: "RE-INIT after destroy by Mesh 'ewa:scatter:tree_willow:t1:a0' /
  'ShadowMaterial'", a field albedo disposed at the hero bind and sampled by the shadow pass through
  `reference('map', 'texture', material)`, a node whose value updates only during a render. Two changes:
  (1) `preloadHero` **retires** the replaced field set instead of disposing it; retired sets are released at the next
  `evictExcept`, when the zone's render objects are gone (cost: the field sets of hero surfaces stay resident for the
  zone's lifetime, ≈ 1 MB each at 512² BC7). (2) Defensively, the library calls `beforeRelease` after every re-point and
  before it disposes anything (eviction, the KTX2 placeholder replacing the runtime one). The renderer's hook refreshes
  the sampled-texture bindings of every cached state (`refreshCachedTextureBindings`, `_nodes.nodeBuilderCache`).
  Tests: `material-library.test.ts` (retire then release at eviction, hook order, the refresh itself).

## H6 — per-pass GPU timing (task 6)

Why `passMs` was all null: nothing in play wrote it. §10.10.3 reserves it for the differential harness
(`measurePassMs`), and `resolveTimestampsAsync('render')` returns only the summed frame. three 0.186 can resolve
per-pass times, though. `WebGPUTimestampQueryPool._resolveQueries` keeps one duration per render-context uid in
`timestamps: Map<uid, ms>` for the last resolved batch, and `Renderer._renderScene` calls
`inspector.beginRender(uid, scene, camera, renderTarget)` with the same uid for every `render()` (`Renderer.js` line
1751). So with `trackTimestamp` on, the host installs a `PassTimer` (`stats.ts`, an `InspectorBase`) that maps each uid
to a §50.2.1 row by render target:
- the scene pass → `opaque`;
- the render targets each graph stage's display nodes own (including the `convertToTexture` RTTs) → that stage
  (`stageTargets`, rebuilt with the graph). The mapping reproduces the §10.10.2 derivation exactly: bloom 11, DOF 9
  (6 + Gaussian 2 + input RTT), TRAA 3, GTAO 1, chroma input RTT 1 (`grade` row), scene 1 (tested);
- `ShadowMap` / `PointShadowMap` / `VSM*` targets → `shadows`;
- the canvas (the output quad + HUD) → `grade`;
- anything else (PMREM bakes, the IBL probe) → `opaque`, as §10.3.3 amortises the bake inside opaque.

After every resolve, `collect` sums the last frame's durations per row into `RenderStats.passMs`. `sprites` stays null:
billboards, decals and VFX render inside the one scene pass (§10.8.1), so only the differential procedure can split
them out. Once `measurePassMs` has run, its numbers are latched. The client does not pass `trackTimestamp`, so in play
`passMs` stays null as §10.10.3 says (proposed entry P4-C2). Measured (Mirevale spawn, 1264×569, cold iGPU): `gpuMs`
108–137, opaque 91–119, shadows 6.9–7.5, gtao 2.9–3.4, traa 1.6–1.9, bloom 0.59–0.67, dof 3.4–4.1, grade 0.95–1.14 ms.
The rows sum to `gpuMs`. Only one resolve is in flight at a time, so a value lags the frame by a few frames.

## H7 — characters from GLB (task 7)

`stage/looks.ts` `createGlbLookSource` reads `models.manifest.json` once, loads each look's GLB once through
`GLTFLoader` + `MeshoptDecoder` + the host's `KTX2Loader` (`/models/${url}?v=${hash8}`), and keeps the one skinned
mesh, its clips and ONE scale for every look (`CHARACTER.heightM / median(bounds height)` = 1.7 / 3.1). Using one
factor keeps a viking's horns taller than a bare head. `CharacterPool`:
- on `spawn`, shows the look's GLB instance when the template is loaded; otherwise it shows the procedural figure and
  requests the load (one request per look), then swaps every live actor wearing that look. A look the manifest does
  not list (for example `ranger_m`) or a failed load keeps the procedural figure (warned once, in dev);
- an instance is `SkeletonUtils.clone(template)`: its own bones, the template's geometry (shared per look), the pool's
  one `'character'` material, `castShadow`, `userData = the rig's { sharp }` (DOF mask). That is one mesh per actor,
  so one draw per pass;
- one `AnimationMixer` per instance. `idle` / `walk` / `run` weights come from the existing gait blend
  (`1 − walk`, `walk · (1 − run)`, `walk · run`). Emotes play `victory` (wave, happy, heart, cool), `defeat` (sad) and
  `standup` (alert) over them with a 10/s fade. `mixer.update(dt × timeScale)` runs in the pool's frame hook with no
  per-frame allocation;
- a despawned instance is recycled per look, not re-cloned. `dispose()` stops and uncaches the mixers, disposes the
  skeletons and the look source (template geometries and materials).
`RendererOptions.modelsUrl` (default `/models/`, null = procedural only). Test: `actors-glb.test.ts` (4 tests, a
synthetic template shaped like the pipeline output). Legendary GLBs (§10.7.7, LOD1 beyond 40 m) are not wired: no
render subsystem draws a legendary yet, and battle creatures are billboards. Left open.

## H8 — fog and readability (task 8)

The zone palettes already carry the amended grove density: 0.018 × `FOG_SCALE` 0.38 = 0.00684 m⁻¹. Feet at 26 m are
16.3 % fogged, a 12 m battle close-up 7.9 % (5.5 % at 1 m height), the 4 m inspector 2.7 %. But the host defaults
(`GROVE_LIGHTING.fogDensity`, `createHeightFog`) were still the draft's 0.018. Those defaults are what every zone-less
view renders (boot, the part-3 lineup / inspector demo, frames before `loadZone` applies the zone palette), which is
where part 3 saw the washed-out inspector. Both are now `GROVE_FOG_DENSITY = 0.018 × 0.38` (test: equals
`PALETTES.grove_mirevale.fogDensity`, 16 % at 26 m, < 3 % at 4 m). Some zone rows keep their own densities (mire
route 0.02 × 0.38, rift 0.03 × 0.38); those are within §10.3.7 ("palette values for grove").

## H9 — `resolveMove` never moves farther than the step (coordinator item 1)

Rule 4 probed the capsule radius around the TARGET (up to step + 0.35 m) and the stuck-inside escape returned the
nearest passable sample (up to 4 m). The server counts a step over its speed cap as a rejection and kicks after 30,
which the client's two-player runs hit at walls. Now rule 4 probes AT THE STEP LENGTH around the START, at ±22.5°, ±45°,
±67.5° and ±90° from the desired direction (never backwards), taking the first that passes, and the escape walks toward
the nearest passable sample by at most the step. Invariant tested over the 20 000 random displacements:
`|result − start| ≤ |d|`. A head-on wall case slides along the wall at exactly the step length, and a start inside a
3 m blocker walks out at 0.1 m per call.

## H10 — battle HUD bars (coordinator items 2, 3)

`placeBars()` centres each bar above its battler's anchor and clamps it inside the screen margins. It then moves the
bar off three reserved boxes (the turn label's `HUD.turnBandW 320 × turnBandH 34` box at its old position, the party
strip, and the clock / quest hint) by the smallest move among up / down / left / right that stays on screen. Finally it
moves the bar past any earlier bar (below, else above, else beside), so bars never overlap. The dirty-region box and
the draw both use the placed positions. A first version reserved a full-width band under the top row. In the sandbox
battle shot that pushed the far battler's bar down onto its own sprite (the far battler stands at the top of the
battle frame), so only the label's box is reserved now. Test (`hud.test.ts`): the near battler's head at the top centre,
the far one off the right edge, both on one spot, the bottom-left corner, and a bar grazing the label that moves up a
few px instead of down.

## H11 — tree crowns for the shot camera (coordinator item 5)

The zone builder registers one crown sphere per scatter tree on the zone's `TerrainCollider` (`addCrown`), including
the unwalkable 16 m margin forest and the skirt treeline, which have no blockers. The sphere is the tree kind's leaf-card
bounding box (lod0), rotated and scaled per instance, radius 0.85 × the half extent. mire_route registers > 500. Query:
`crownClearance(a, b)` returns the first entry parameter along a segment (a start inside a crown counts as clear), plus
`inCrown(p)`, both allocation-free on a 4 m grid. `DioramaRig` takes `occluders` (the wiring passes the loaded zone's
collider, null once it is disposed). In a battle or inspector shot the camera is pulled in along the orbit ray to
0.4 m in front of the first crown between it and the orbit centre, never closer than 3 m, weighted by the shot blend.
The diorama camera (high above the canopy) is untouched. Tests: collider (entry parameter, pass-over, start-inside) and
rig (a crown two thirds of the way to the camera pulls the shot in and leaves it outside every crown; diorama unchanged).

## Proposed SPEC CHANGELOG entries (not applied — the SPEC is not edited here)

- **P4-C1** §40.5.2 `scatter.instanced`: "for every scatter kind present the dump lists 3 LOD tiers + `impostor`" →
  "tree kinds list lod0–lod2 + impostor; other kinds list the tiers they are drawn at (≥ lod0 + lod1), since small
  kinds are not drawn beyond 90 m (render Part 2 Z2)". As written, every real dump fails (render Part 4 H2).
- **P4-C2** §10.10.3: "`passMs` … during play every entry is null" → "… null unless the renderer tracks timestamps;
  then the host fills it per render context (scene pass → opaque, stage targets → their row, shadow maps → shadows,
  canvas → grade, `sprites` null). The differential procedure of §50.2.3 remains the budget measurement and overrides
  the per-context values once run" (render Part 4 H6).
- **P4-C3** §10.1.2 step 8 and §10.5.9: `loadZone` resolves after `compileAsync` has pre-compiled the zone and the
  warm-up group with the zone's light set (the R6 recommendation, done), keeping the scene pass's target, MRT, call
  depth and TRAA's velocity projection for the whole compile. The first zone frame then builds only shadow-pass
  variants and post quads (measured 4 + 4 programs, 0.3 s CPU vs 10.1 s). `RendererOptions.onCompileProgress` reports
  progress (render Part 4 H4).
- **P4-C4** §10.6.2 rule 4: "8 directions of the capsule radius (0.35 at 45° steps) around the target" → "8 directions
  at the step length around the start, ±22.5°…±90° from the desired direction, smallest angle first", and the
  stuck-inside escape "steps toward the nearest passable sample by at most the step length". Invariant:
  `|result − from| ≤ |(dx, dz)|` (render Part 4 H9).
- **P4-C5** §10.10.1 `ZoneDump`: add `materials[].side`, `geometries[].sharedBy / kind / tier? / instancedMesh` and
  `lightSources[] { id, lightDistance }` to the verbatim type (the fields §40.5.2 says the dump gains; render Part 4 H2).
- **P4-C6** §10.2.3 / §10.5.9: "`preloadHero` … releases the surface's field set" → "retires it; retired field sets
  are released at the next `evictExcept`", and the hero stream starts after the zone pre-compile. three 0.186's shadow
  pass re-initialises a texture disposed while render objects of the zone can still be created (render Part 4 H5).
- **P4-C7** §10.7.7: all looks are scaled by ONE factor `1.7 m / median look height`; emotes play
  `victory` / `defeat` / `standup` (the pipeline keeps no emote clips) (render Part 4 H7).
- **P4-C8** §10.9 `battle` region: bars are clamped inside the margins, kept off the turn label, the party strip and
  the clock, and never overlap (render Part 4 H10).
- **P4-C9** §10.7.4: the battle / inspector camera never enters a tree crown. The zone collider exposes crown spheres
  and the rig pulls the shot in along its orbit ray (render Part 4 H11).

## H2 addendum — sprites outside the zone root

Creature billboards live in the sprite pool, outside the zone root, so a zone dump never listed them and
`sprites.nearest` could not see them. `DumpInput.spriteScan` (the host passes its scene) adds one `sprites[]` row per
billboard material found anywhere in the scene. `materials[]` stays the zone root's set, which is what
`counts.materials` counts. Test: `zone-dump.test.ts` (a pool outside the root yields `{ atlas, magFilter 1003,
anisotropy 1 }` read from `userData.ewaAlbedo`).

## Measured summary (dev iGPU, cold compiles)

| Metric | before | after |
|---|---|---|
| caps (render targets / programs) | 24 / 96 (every zone flagged) | 41 / 128 (Mirevale 34 / 97 passes) |
| programs after step 8 / after `loadZone` / after the first zone frame | 79 / 79 / 107 | 79 / 91 / 97 |
| render targets (Mirevale / battle demo) | 34 / 34 | 34 / 36 (battle: +2 beacon shadow maps, unchanged by this part) |
| first zone frame CPU / to GPU idle | 10.1 s / 48.9 s | 0.19–0.34 s / 1.9–3.4 s |
| `createRenderer` (step 8 incl.) | 43.0 s | 16.4–23.0 s |
| `loadZone` | 7.2 s | 37–53 s (the compile moved here, incl. LOD / far tiers) |
| leak after unload (rt / tex / attr / prog / geo) | +1 / +1…+2 / 0 / 0 / 0 | 0 / 0 / 0 / 0 / 0 (immediate and after a full cycle) |
| `stats().passMs` in the sandbox | all null | resolves per row (Mirevale: opaque 91–119, shadows 6.9–7.5, gtao 2.9–3.4, traa 1.6–1.9, bloom 0.6, dof 3.4–4.1, grade 1.0 ms; battle demo: gpu 29–37, opaque 20, dof 4.8 ms) |
| actor | procedural figure, 1 mesh | GLB look (6 492 tris, 23 bones), 1 mesh; 6 draws per actor per frame = beauty + 4 cascades + the local spot, the same count as a procedural rig |
| DOF A/B, battle demo (same frame) | — | mean absolute difference 1.6 / 2.7 levels per channel around the far / near battler (max 66) |
| fog on the 4 m inspector | 0.018 host default | 0.0068; contrast σ 49.9 → 51.3, nearly identical at that distance |

## Tests (Part 4)

Render + asset-audit: **238 tests in 22 files, all passing** (baseline 215 in 20). New files: `test/zone-dump.test.ts`
(dump on the built slice zones, housings both directions, sprite scan) and `test/actors-glb.test.ts` (GLB looks). Extended:
`stats-dispose` (caps, per-context pass aggregation, `PassTimer`), `post-graph` (DOF mask CoC, stage → render-target
map), `collider` (step-bounded `resolveMove`, crowns), `camera-rig` (crown avoidance), `hud` (bar placement),
`material-library` (retire / `beforeRelease` / refresh), `zone-dispose` (hero gate), `lighting` (fog default),
asset-audit `rules` (caps) and `zone-dump` (new fields, drift keys). `packages/client` (read-only check): `tsc -b`
clean, `zoneSpecFor` snapshot unchanged, and the client suite passes.

## Sandbox (Part 4)

`EWA_SANDBOX_NO_HMR=1` disables HMR for measurements. After a dependency re-optimisation, reload the page by hand
(vite cannot reload it without HMR). URL flags: `&track=1` (GPU object tracker), `&hold=1` (defer the first zone frame;
`release()` renders it), `&precompile=0` (the pre-H4 path). `window.__ewaSandbox` adds `timing()`, `newPrograms()`,
`live()`, `leaks()`, `setTrackPhase(p)`, `setDofMaskedCoC(bool)`, `setFogDensity(d)` and `release()`. The lineup demo
walkers are two manifest looks (`casual_male`, `cowboy_female`) plus `ranger_m` (not in the manifest: procedural).

## Open (not done in Part 4)

1. **Legendary GLBs** (§10.7.7, LOD1 beyond 40 m): no render subsystem draws a legendary yet (battle creatures are
   billboards), so they are not wired. `createGlbLookSource` already passes the host `KTX2Loader` to `GLTFLoader`.
2. **`onCompileProgress` → BootScreen:** the option exists and reports progress; the client has to pass it into
   `createRenderer` and show it (client file, not changed here). Zone loads now take 37–53 s cold on the iGPU, and
   that time is in `loadZone`. A browser GPU shader cache (warm runs) should cut it; not measured.
3. **Shadow-pass variants and post quads** still compile on the first zone frame (4 + 4 programs, ≈ 0.3 s CPU).
4. **`scatter.instanced`** fails every real dump by design until P4-C1 is decided.
5. **Browser-side audit run:** the new dump fields are verified in node on the built slice zones and through the drift
   test. A `dump()` from the browser sandbox piped through `pnpm audit:assets` was not re-run after the last change.
6. **DOF gather leak:** out-of-focus background pixels next to a sharp sprite still gather its colour within their own
   CoC (H3). Removing that needs depth-weighted taps inside `DepthOfFieldNode`, i.e. a custom DOF node.
7. The `sprites` row of `passMs` stays null in play (inside the scene pass); only the differential probe splits it.

---

# Part 5 — slice fixes from the M2 audit (2026-09-30)

Scope: the first M2 audit shots (battle arena full of tall grass, the battle HUD hiding the player's battler, a wild
creature invisible in tall grass), the two-phase zone compile, the client's compile progress, the SPEC sync of the
Part 4 entries, and the audit blockers M2-battle-5/6/7/8, M2-spawn-noon-9 and M2-gym-dusk-7 plus the capture
harness's findings (heading convention, counts after an await, `passMs` all `opaque`). SPEC entries: CHANGELOG
2026-09-30 (P4-C1 … P4-C9 and one per change below). Measurement setup as in Part 4 (render sandbox, headless Chrome
over CDP, fresh profile, `--disable-gpu-shader-disk-cache`, Intel Gen-12 iGPU).

## T1 — the arena clears the ground cover (and the props) in its ring

- **`ScatterMask`** (`zone/scatter.ts`, one per zone root via `scatterMaskFor(root)`; every `ScatterField` of that
  root reads it, so the builder did not change): 24 disc slots `{ x, z, inner, outer, floor, classes }`. `sync()`
  writes a masked instance with its vertical axis scaled by the disc factor (`floor` inside `inner`, smoothstep to 1
  at `outer`), or a zero 3×3 at a factor ≤ `MASK_HIDE_BELOW` 0.04 (degenerate: nothing rasterises, beauty or shadow).
  Cover classes by kind name (`coverClassOf`): ground (`tall_grass`, `grass_tuft`, `flower_patch`), small (bushes,
  `rock_b`, stumps, logs), large (`rock_a`), tree. A mask change rewrites only the chunk slices a disc reaches or
  reached (per chunk `dstAt` / `masked`), uploaded as one update range per tier grown in place (`extendUpload`, no
  allocation after the first range object). A chunk rewrite (tier or frustum change) re-applies the mask. Source
  matrices and the digest are untouched.
- **Stage** (`stage/battleStage.ts`): `dress` → `coverArena(on)`: slot 2i hides ground cover inside 4.9 m, easing
  back by 6.6 m; slot 2i+1 hides small + large props inside 5.0 m (hard edge). Main arena + 3 spectator arenas (slots
  0–7). Cleared when the arena has sunk (`hideArena`) and in `dispose`. `setGroundCover(mask, cut)` comes from the
  wiring's `onZone` (null when the zone is disposed: the renderer now calls `onZone(null)` from the handle's dispose).
- **Prop cutaway** (`stage/propCutaway.ts`, audit M2-battle-8): hand-placed props are merged per chunk
  (`ewa:props:*`), so a fence post cannot be hidden per object. Triangles whose centroid is inside 5.0 m become
  degenerate (indexed: the three indices become one; otherwise the vertices collapse onto the first); the overwritten
  range is saved and restored byte-exactly on undress; geometry views sharing the attributes follow.
- **Seating** (found in the sandbox shots): the ring stood at the centre's ground height and a slope hid its uphill
  half; it now sits on the highest of 12 rim samples, capped by the 0.45 m skirt.
- **Pillar 7 test** (`ground-cover.test.ts`): dress → grass inside the ring zero-scaled, the post inside the ring
  degenerate, the one at 20 m untouched, `root.children` and the light list identical; undress → matrices and index
  buffer byte-identical to before.

## T2 — the battle camera frames both battlers above the DOM panel

- `battleFraming(fov, topShare, bottomShare, nearH, farH)` (`camera/battle.ts`, pure): the smallest distance in
  [12, 22] m (0.25 m steps) and the downward tilt that put the near battler's feet and both tops inside the band (2 %
  shake head-room at each edge). Exact in angle space: a tilt of α about the camera's right axis raises every point's
  vertical view angle by α. A view-offset lens shift was rejected: TRAA owns `camera.view` every frame.
- `DioramaRig.setShotInsets(topShare, bottomShare)` (default: the SPEC panel, 28 % + margin = 0.307) and
  `setBattleSubjects(nearM, farM)` (the stage reports the tallest battler per side on every layout); changes during a
  battle ease over 300 ms. The wiring's `setBattleInsets(topPx, bottomPx | null)` converts px (adding the far bar's
  allowance `margin + barLift + barH` at the HUD scale) and sets `hud.setBottomInset`.
- Per frame in a battle shot: `composePose` → **`correctTilt`** (the final camera — after the H11 crown pull-in and a
  cue — is re-tilted until the near feet clear the band, and down again while the tops are above it, as far as the
  feet allow) → a cue's push / orbit / aim is **bisected back** (`CUE_FIT_STEPS` 6) whenever the band's slack goes
  negative (feet, tops, and |NDC x| ≤ 0.72) → the **shake** uses at most the remaining slack / 1.5. At push-in the
  shot first **orbits to a clear yaw** (`CROWN_YAW_STEPS` ±15°…±45°) when the orbit ray enters a crown: in a
  mire_route grove the H11 pull-in alone left the camera 7.6 m from the arena, where both battlers cannot fit.
- HUD: `setBottomInset(cssPx)` lowers the battle bars' floor (`yMax`); bar stacking respects it (M2-battle-6).
- Tests (`battle-framing.test.ts`): solver; pushed-in pose at 1440×900 and 1280×720; every frame of impact /
  attacker / ko cues inside the band with shake on (the pushes are scaled); eased resize; bars above the panel.
- Shots (sandbox, `?zone=mire_route&x=-80.32&z=10.7&demo=battle&ax=-80.32&az=10.7&bg=0&t=12`, with a DOM panel
  stand-in of 28 vh + 24 px): `after-battle-1440-{a,b,c}.png`, `after-battle-1280-{a,b,c}.png`. The harness re-shoot
  is in `.screenshots/audit/M2/`. Before: the committed harness shot `.screenshots/audit/M2/mire_route/
  battle--80.32_4.38-full.png` and the superseded `battle--80.32_10.7-full.png`.

## T3 — wild creatures readable in tall grass

`stage/groundCover.ts` `GroundCoverReveal` is created by the wiring and applies to every billboard of the pool, so
the client's `SpawnViews`, the harness and the sandbox need no wiring. Every 150 ms, the ≤ 16 nearest *shown*
billboards (in the scene, every ancestor visible; an engaged spawn is hidden, so it is not revealed) within 15 m of
the camera focus get a ground-class disc: grass inside 0.55 m drops to 20 % height, back to full by 1.35 m; the
effect is full inside 9 m and fades out by 15 m in 0.1 steps. Slots are stable (8–23), and `ScatterMask.set`
ignores changes < 1 cm, so an idling creature rewrites nothing. Distant creatures keep their grass. Shots:
`t3-reveal0.png` / `t3-reveal1.png` (`?zone=mire_route&x=-80.94&z=11.62&h=1&zoom=0&demo=wild&wild=…&reveal=0|1`).
Test: `ground-cover.test.ts`.

## T4 — two-phase zone compile

What the data said (`?pipes=1` times every `createRenderPipeline(Async)` and names the render object behind it): a
mire_route zone compile is **23 unique render pipelines at 1–5 s of driver time each** (49 s summed, 20 s wall with 4
in flight); every other render object is a pipeline-cache hit. Of the 23, the first view at the spawn needs about 12.
The rest are the warm library quads (slate roof 4.7 s, wet rock 2.9 s, plaster), the beacon housing (2.2 s), a far
set-piece (boardwalk: tall-grass card 4.7 s, glass 2.8 s) and water (2.6 s).

- **Plan** (`compilePlan.ts`, pure): units are the zone root's renderable children and each LOD level. Phase 1 = in
  the predicted view (the rig's heading and zoom at `focus`, §10.7.1 pitch, frustum padded 12 m) or within 28 m of the
  player, at the level that view picks (LOD), scatter tiers ≤ 1, not a `:lod2` chunk mesh; plus the subsystem warm
  objects (billboard, decal, VFX, character) except those flagged `ewaCompileDeferred` (the beacon housing). Queue
  order: a new material key first (every worker starts on a unique pipeline), then nearest first.
- **Engine** (`renderer.ts`): each unit is compiled **in place** by one `compileAsync(unit, camera, scene)`. The Part 4
  facts a–d hold per call (target / MRT held by a refcounted `compileHold`, render-context depth patched in the
  prologue, velocity projection, lights from the scene). Phase 1 runs 4 workers, phase 2 one worker with a
  `scheduler.postTask('background')` slot before each unit. Every zone unit starts on `LAYERS.compileGate` (26), which
  the scene camera (and so the shadow cameras, which copy its mask) never renders; a unit is ungated when its own
  compile finished, so no frame compiles zone geometry synchronously. `loadZone` resolves after phase 1 and opens the
  hero stream then (H5c's retire makes a re-point during phase 2 safe; the tracker confirms 0 extra textures).
- **Cancellation**: the handle's `dispose` is wrapped: the run is cancelled, `onZone(null)` is sent, then the zone is
  disposed. A wrapper around three's `NodeManager.getForRenderAsync` (only `compileAsync` calls it) throws
  `COMPILE_ABORT` before and after the node build of a cancelled run's render object, so three stops before the
  geometry upload, the bindings and the pipeline. Afterwards the unit's meshes get `dispose` again, which releases
  render objects created after the zone's dispose.
- **Persistent objects** (`RendererSubsystems.persistent`): the main arena compiles at boot (its attributes are part
  of the baseline) and first in every zone's phase 2, with the beacon housing.
- API: `loadZone(spec, { focus })`, `compileIdle()`, `RendererOptions.backgroundCompile` (default true; **false by
  default when `trackTimestamp` is set**, so the harness keeps capturing fully compiled zones with no change on its
  side), `CompileProgress.phase` `'boot' | 'zone' | 'background'` counting units.

Measured cold (fresh profile, no shader cache). Machine load varied during the session, so every comparison below is
within one run set:

| | Part 4 path (session start, loaded machine) | single-phase now (`&bg=0`) | two-phase now |
|---|---|---|---|
| mire_route `loadZone` | 26.0 s / 23.8 s (compile 22.4 s span, 23 pipelines) | 11.3 s (compile 9.9 s, 291 units, 26 pipelines) | **6.6 s** (phase 1 5.2 s, 51 units, 12 pipelines) |
| mire_route background phase | — | — | 18.2 s, 240 units; frame gaps p50 33 / p95 50 / max 100 ms, none > 100 ms (after it: p95 50) |
| mirevale `loadZone` | 36.6–52.9 s (Part 4 table) | — | **10.4 s** (phase 1 8.6 s, 71 units); background 15.1 s |
| handover mirevale → mire_route | ≈ 26 s blocking | — | **7.2 s** blocking, 24.2 s until the background ends; frame gaps max 99.7 ms, none > 100 ms |
| first zone frame to GPU idle | 1.8–1.9 s | 0.7 s | 0.8 s |
| `createRenderer` (step 8) | 18.4–18.9 s | 8.2 s | 8.1 s |

An earlier two-phase run on the loaded machine measured mire_route `loadZone` 9.1–10.2 s (phase 1 7.2–7.8 s) and a
background phase of 26.6–40.6 s with 15–80 frames of 100–167 ms. Those gaps coincide with the driver compiling a
pipeline (GPU process) and with node-build chunks of three's `buildAsync` (≈ 30 ms each, profiled). The worst long
tasks (370–750 ms) are the synchronous work right after `loadZone` resolves (the first zone frame, hero uploads), not
the background phase.

**Leaks** (`?track=1`): disposing Mirevale **while its background phase runs**, then two full cycles and a final
unload: geometries, textures, render targets, attributes and attribute bytes **0**, `leaks()` empty. **Programs +2,
constant** (not growing across cycles; the same with the single-phase path). By name they are shadow-pass and
light-set variants that the persistent warm objects keep from the last zone's light set; nothing renders those
objects again until the next zone re-keys them. Part 4 measured 0; see Open.

## T5 — the client's compile progress (client notes part 5)

`World3D` passes `onCompileProgress`; `bootProgress.WorldBoot` gains `compile` and `background`. The overlay shows
"Compiling shaders n / m" and "Preparing Mirevale n / m" as a real bar, comes back for a handover's blocking phase
("Travelling to …") until the new zone's first frame, and `BackgroundCompile` is the small corner pill ("Preparing
distant scenery n / m") while phase 2 runs.

## The occluder fade (audit M2-spawn-noon-9)

`materials/occlusion.ts`: every non-terrain library material gets `maskNode = occlusionKeep(u.occlusion)`. Fragments
within a capsule (full inside 1.2 m, eased out by 1.8 m) around camera → player chest (focus + 0.9 m), at least
1.0 m in front of the player, are dithered away by interleaved gradient noise that keeps 12.5 % (TRAA resolves it),
scaled by `1 − shotBlend`. `pass` is a render-group uniform set per render call: 1 only when `frame.camera` is the
scene camera, so shadow maps and probes keep the occluder; solids get a constant `maskShadowNode` so their shadow
programs do not carry the fade. The host writes the uniforms each frame (`setOcclusion`, zero allocation). Shots:
`occ-spawn-fade0/1.png` (Mirevale (0, 6), rig heading 2 = the SPEC wording's heading 0, a player actor at the focus):
the player hidden by the heart-tree crown → visible through a soft-edged cutaway. Test: `compile-plan.test.ts`.

## Budget and harness findings (B1, B2)

- **B1** `counts()` / `dumpZone()` read the snapshot `frame()` takes at step 6 (three's rAF resets `info` before the
  next frame). `PassTimer` keeps two generations of uid → row and never deletes on `collect`: three's timestamp pool
  returns the previous batch unchanged when no query is pending, so the harness's `gpuFrameMs()` beside `frame()`'s
  own poll resolved the same batch twice, and the second pass found every uid gone → all `opaque` (client H7).
- **B2** the inspector (now always installed; timing only with `trackTimestamp`) counts the draw calls rendered into
  shadow maps (a typed stack over nested renders, zero allocation). `counts()` adds `beautyDrawCalls` /
  `shadowDrawCalls`; `dumpZone().shadowDrawCalls` is the measured value. The draw-call cap is beauty + post
  (`budget.counts.drawCalls` = `drawCalls − shadowDrawCalls`; `budgetRules.ts` reads `beautyDrawCalls`). Mirevale's
  406 / 408 were ≈ 160 beauty + post. Tests: `stats-dispose.test.ts`, asset-audit `rules.test.ts`, client
  `harness-budget.test.ts`.
- **Heading convention**: the rig is kept (heading 0 at the spawn shows the player in front of the heart tree);
  SPEC §50.6.1's words now follow it. The harness's `words` reading (`rig = (h + 2) & 3`) must become the identity
  (harness owner).
- **Type badges** (M2-battle-7): `HudModel.battle.bars[].types` (optional), 3-letter badges at 14 px / weight 800 on
  the type colour (the colourblind table through the stage's `setTypeColors`), ink chosen by luminance;
  `HUD.barW` 240.

## SPEC sync (task 6)

The nine Part 4 entries (P4-C1 … P4-C9) are applied to the part files with one CHANGELOG entry each, plus entries for
T1, T2, T3, T4/T5, the occluder fade, the badges, B1, B2 and the heading convention (18 entries dated 2026-09-30,
newest on top); `.design/SPEC.md` is regenerated with `assemble.mjs`. P4-C1: trees need lod0–lod2 + impostor, other
kinds the tiers they are drawn at (≥ lod0 + lod1); `tools/asset-audit` `scatter.instanced` and its test follow, and
`budget.counts.drawCalls` measures beauty + post.

## Tests (Part 5)

New: `ground-cover.test.ts` (mask, Pillar 7 arena, reveal, cutaway), `battle-framing.test.ts`, `compile-plan.test.ts`
(plan, occluder mask + gate, badges). Extended: `stats-dispose.test.ts` (double resolve, shadow draws),
`camera-rig.test.ts` (insets for the §10.7.4 pose), asset-audit `rules.test.ts`, client `harness-budget.test.ts`.

## Open

1. **Programs +2 after unload** (constant; see T4 Leaks). Likely the persistent warm objects keeping the last zone's
   light-set variants; re-keying the warm group after each unload would close it at a compile cost.
2. **Props between the camera and the ring** (a lamp post in the sandbox shot) stay: only props inside the ring are
   cut, and the occluder fade is off in battle shots.
3. The **harness's `words` heading reading** must follow the amended §50.6.1 (not a render file).
4. GLB character looks compile synchronously on their first appearance (skinning with the look's bone count). Answered
   by Part 6: the KayKit bodies all have 23 joints and the warm-up frame compiles that skinning program.

---

# Part 6 — KayKit 3D characters (2026-10-05)

> **Superseded 2026-12-23** by "The sculpted people" at the end of this file: the bodies, the atlas, the accessories and
> the shared clips are gone. What still holds from here: the gait by measured speed (C4), the facing (C5), the clip and
> pose weights (C6, except that the wave is a clip now), the shadow casters and culling (C8) and the grounding and
> anchors (C9). The numbers under "Measured" are the old set's.

Scope: the user's decision of 2026-10-05 — "3D people with 2D creatures" — with the KayKit "Adventurers 2.0" free
pack (Kay Lousberg, CC0) instead of the Quaternius mannequins. Creatures stay lit billboards (§10.4). The pixel-art
character runtime of 2026-09-30 (`sprites/characterAtlas.ts`, `sprites/characterAnim.ts`, the instanced card path in
`stage/actors.ts`, `test/characters.test.ts`, `public/characters/`) is deleted; `RendererOptions.charactersUrl` is gone.
The asset side is `tools/model-pipeline` (IMPLEMENTATION-NOTES K1–K8). SPEC: §10.7.6, §10.7.7, §10.5.8, NN 2, §40.2,
§40.6 (CHANGELOG 2026-10-05). Measurement setup as in Parts 4–5 (render sandbox, headless Chrome 154 over CDP, Intel
UHD / Gen-12 iGPU, D3D12, 1280 × 720 shots).

## Layout

| File | What |
|---|---|
| `stage/looks.ts` | `models.manifest.json` v2 mirror (`parseCharacterSet`), `resolveLook` (variant → base look → hash pick), `CharacterSource` (the seam) and the browser `createGltfCharacterSource` (GLTFLoader + MeshoptDecoder + the host's KTX2Loader; manifest, clips and atlas once; each shape / accessory once, on first use) |
| `stage/characterMaterial.ts` | the one `'character'` material and its uniforms |
| `stage/actors.ts` | `CharacterPool`: rigs, bodies, accessories, gait, facing, emotes, decals, shadow casters, LOD, anchors, warm-up |
| `stage/wiring.ts` | builds the pool with `createGltfCharacterSource({ baseUrl: modelsUrl, ktx2 })` |
| `test/actors.test.ts` | 12 tests over a synthetic source shaped like the pipeline output |
| `sandbox/part3.ts` | `?demo=people`: the 24 looks in two rows, creature billboards for scale, walkers / runners; walkers move inside the renderer's frame hook, so `shot()` frames animate |

## Design

**C1 — one material, a tile per actor.** Every body and accessory draws with ONE `MeshStandardNodeMaterial`: albedo =
the atlas sampled at `(tileCell + uv) / (columns, rows)` with `tile = userData.ewaTile`, an OBJECT-scope uniform (the
same mechanism as the DOF `sharp` bit). 24 looks cost no material and no program: the material count of the sandbox
stays 15 from 0 to 48 actors. The atlas is a texture node re-pointed once from a 4 × 4 placeholder to the KTX2 (the
placeholder lives until `dispose`, so no render object can re-initialise a disposed texture — H5c). The KTX2 is BC7
on this GPU with `colorSpace = SRGBColorSpace` (sampled linear), level 0 only, `LinearFilter`.

**C2 — colour.** KayKit swatches are painted for flat renders (skin #f5b993, cloth whites at 0.97); under the noon key
+ sky fill + ACES the first sandbox lineup clipped faces and shirts to near white. `albedoGain` 0.72 (linear) and a
saturation of 1.18 around the luminance bring the characters into the baked world's albedo range with their hues
(checked on close-ups of all 24 looks at noon and dusk). Readability at night (audit M2-gym-dusk-6): an albedo floor
of 0.05 and a warm rim (`pow(1 − |n·v|, 3) × 0.22`) in `emissive` — at noon a few percent, at night the silhouettes,
faces and clothing stay legible between lamp pools (`kk-night-wide`). Roughness 0.8, metalness 0, double-sided
(capes are single sheets), flat normals at harvest level 2, mask MRT x 0 (GTAO applies to 3D bodies) / y `sharp`.

**C3 — bodies.** `SkeletonUtils.clone(template.scene)`: own bones, the template's geometry shared per shape, the pool
material. Clones are recycled per shape on despawn (and accessories per id). The root carries the manifest's one scale
(0.6819); each body has a fixed bounding sphere (model units: centre y 1.1, radius 1.75), so frustum culling works
without per-frame skinned bounds. All KayKit shapes have 23 joints, so one skinning program serves every shape.

**C4 — gait by measured speed.** The protocol moves players at 4.2 m/s (walk input) and 7 m/s (run); a 1.55 m chibi's
walk clip covers 0.55 m/s and its run 2.30 m/s at time scale 1 (the pipeline's planted-toe measurement × scale). So
the gait follows the measured ground speed, not the flags: speed = smoothed displacement / dt (τ 0.1 s; a jump > 3 m
in one update measures nothing), stand below 0.25 m/s, walk → run blended between 1.1 and 1.7 m/s, and each clip
plays at `speed / natural speed` (walk ≤ × 3.2, run ≤ × 4; at 4.2 m/s the run clip plays × 1.83, at 7 m/s × 3.04).
Measured in the sandbox (`march`, 4 actors, 150 frames, a toe counts as planted within 2 cm of its lowest point):
mean planted-toe velocity along the walk −0.04 m/s at 0.7 m/s and −0.06 m/s at 1.0 m/s (the foot stays put; the
unsigned mean of 0.26 m/s is toe roll that cancels), 0.12 m/s at 4.2 and 0.13 m/s at 7 m/s (2–3 % of the body
speed). Inside the 1.1–1.7 m/s blend the two cycles mix and slide (0.49 m/s at 1.4 m/s); actors rarely sit there.
A `moving` actor that does not move stands. Each actor starts its cycles at a hash phase (a crowd does not march in
step).

**C5 — facing.** The displayed yaw turns toward the heading at 14 / s along the shortest arc (3.0 → −3.0 rad goes
through ±π); the first transform snaps.

**C6 — emotes.** KayKit ships no wave and nothing downcast. wave = procedural (after the mixer: the right upper arm
aimed up and out, the forearm swinging ±0.42 rad at 2.2 Hz, by world-space aim, so no bone axis is assumed); sad =
procedural bow (head 0.42 rad, chest 0.16 rad about the actor's right axis); happy and heart = `cheer` (a hop,
looping for the 2 s); alert = `flinch`; cool = `use`. Clip emotes take weight from the gait (base = 1 − emote weight,
so the weights always sum to 1 — below 1 the bind T-pose bleeds in, which the first procedural wave showed);
procedural ones keep the full gait under them. Emotes play while standing and yield to walking.

**C7 — accessories.** A clone of the accessory's mesh node (its quantization transform) with the manifest's slot
rotation baked in (`T(R·p)·R·S`, no extra node), parented to the hand-slot joint, `castShadow` false, its own
`userData` (the look's or the source texture's tile, the actor's `sharp`). The slot rotations were measured in the
sandbox (idle: right slot +X down, left slot +X up, +Y forward along the forearm): mugs stand upright in the right
hand, books and shields hang upright in the left with their face outward.

**C8 — shadows and LOD.** After the per-actor update the pool sorts its 48 slots by camera distance (insertion sort,
no allocation) and lets the nearest 12 bodies within 45 m cast; accessories never cast. Accessories hide beyond 45 m;
bodies are hidden (and their mixers skipped) beyond 140 m. At the diorama distances (camera 20 / 26 / 34 m from the
player) every visible actor of a busy frame is within 45 m.

**C9 — grounding and anchors.** Feet on the collider; one instanced contact decal (the §10.4.7 material, 0.85 m, on
the collider normal, 1 cm up) for every actor: one draw. The nameplate / emote anchor is the head joint's world
position raised to the look's top (`heightM − headRestY × scale`, + 0.18 m), so plates follow a hop or a bow and sit
above helmets and the straw hat.

**C10 — loading and warm-up.** Until its shape arrives an actor shows its decal and nameplate (one request per shape
per renderer). The warm-up frame (§10.1.2 step 8) renders a 23-bone `SkinnedMesh` with the shipped attribute formats
(int16-normalised position and normal, uint16-normalised UV, uint8 joints, uint8-normalised weights) and a rigid
accessory, both on the character material and casting shadows, so the skinned and rigid programs exist before the
first character.

## Measured

Sandbox diorama, noon, `?demo=people` (`window.__ewaSandbox.counts()` after 40 settled frames):

| | beauty draws | shadow draws | programs | materials | bodies / shadow casters / accessories shown |
|---|---|---|---|---|---|
| 0 actors | 73 | 112 | 112 | 15 | 0 / 0 / 0 |
| 24 actors (every look) | 110 | 158 | 114 | 15 | 24 / 12 / 12 |
| 48 actors | 146 | 161 | 114 | 15 | 48 / 12 / 24 |

Per actor: 1 beauty draw + 1 per shown accessory; shadows are capped by the 12 casters (+ 46 at 24 actors, + 3 more
at 48). The decal is 1 draw for all. Programs: +2 over the warm-up when the first real bodies draw.

Client harness re-shoot (`harness:shots -- --set M2`, 1440 × 900; `.screenshots/audit/M2/{mirevale,mire_route}/`) and
a short budget probe (`harness:budget -- --frames 60 --warmup 30 --no-diff --report-only`, a fresh session per zone):

| Shot | beauty draws (HEAD → now) | shadow draws | materials | programs, shots run (HEAD → now) | programs, budget probe | player mask coverage (HEAD → now) |
|---|---|---|---|---|---|---|
| mirevale spawn-noon | 109 → 110 | 247 → 247 | 18 | 101 → 107 | 107 | 0.667 → 0.495 |
| mirevale gym-dusk | 106 → 107 | 288 → 288 | 18 | 128 → 139 | 107 | 0.749 → 0.559 |
| mirevale lamps-night | 124 → 125 | 271 → 267 | 18 | 128 → 139 | 107 | 0.749 → 0.561 |
| mirevale link-east | 74 → 74 | 77 → 77 | 18 | 128 → 139 | 107 | 0.754 → 0.560 |
| mire_route sprite-edge | 80 → 80 | 92 → 86 | 13 | 103 → 111 | 111 | 0.584 → 0.523 |
| mire_route battle (6 spectators) | 114 → 116 | 201 → 199 | 13 | 122 → 137 | 111 | 0.710 → 0.609 |

Draw calls and materials are unchanged within ±2 (the scenes hold 1–7 characters). The player's mask coverage is
measured on the harness's player cylinder (now 0.4 × 1.6 m for the chibi; a wide head over narrow legs fills less of
it) and stays above the 0.45 check. Programs: the shots run keeps every post variant it built (reduced, mask) alive,
so it climbs with the session (audit M2-gym-dusk-8: HEAD already read 128 there); the character material adds its
skinned / rigid beauty and shadow programs per light set on top. A fresh session at the same positions reads 107
(Mirevale) and 111 (Mire Route, the battle included), inside the 128 cap.

Spectators: a battle's six `spectator_<seed>_<i>` ids resolve to deterministic base looks. Plain FNV-1a (`hash01`)
barely moves its high bits when only the last character changes, so the first re-shoot had six ninjas around the
arena; `pickHash` adds a murmur3 finaliser (re-shot: a mixed crowd).

## Tests

`test/actors.test.ts` (new, 12): manifest v2 parsing; look resolution; no source → decals only; shared geometry per
shape, own skeleton, the one material, the per-actor tile, one load per shape, scale; accessories on the joint with
their tile; gait by measured speed with foot-matched time scales, flags alone stand; shortest-arc facing; emotes
(clip, yield, timeout); nearest-12 shadow casters, accessory LOD and culling; recycling; anchors; exact dispose; the
warm-up body. Removed: `test/characters.test.ts` (the pixel path). Render total: 22 files + this one.

## Open

1. **Programs over 128 in the harness's history-dependent runs** (see the table below): the full-effects shots after
   a dusk / night light set read 139, 11 over HEAD's 128, which already sat on the cap because every post variant
   built earlier in the session stays resident (audit M2-gym-dusk-8). The character material adds its skinned and
   rigid programs per light set; a fresh boot at noon reads 107 (cap 128).
2. **Wave / bow are procedural** over the idle (KayKit's free tier has no such clips); a paid KayKit animation pack or
   an authored clip would replace them through `EMOTE_CLIPS` without code changes.
3. The DOF gather noise reads as a fine speckle on out-of-focus faces in the 4 m inspector close-ups (Part 4 Open 6);
   the diorama distances do not show it.


---

# Part 7 — the evolution sequence (2026-10-05)

Scope: the user-approved evolution moment — stage it with the inspector camera, a white glow pulsing between the old
and new silhouettes with rising sparkles and a soft light under it, a light burst and the new form's bounce; flashing
≤ 3 per second at every moment (WCAG 2.3.1), a cross-fade under effective reduced effects, skip; played only after the
server confirmed the evolution (client Part 6). SPEC: §10.4.5, §10.7.5 (+ its VFX table) — CHANGELOG 2026-10-05.

## Layout

| File | What |
|---|---|
| `stage/evolution.ts` | `EVOLUTION` numbers, the two timelines (`EVOLUTION_TIMELINE`), the pure `sampleEvolution(t, reduced, out)` (what is shown, glow, dissolve, light, dim, pulse Hz), `alternationHz`, `spotScore`, the sequence effects (`evolutionRecipes`), the runtime `EvolutionSequence` (implements the contract's `EvolutionHandle`) |
| `stage/battleStage.ts` | `evolve(request)`, `evolution` (the running sequence), the site (`evolutionSite`: main-arena ground-cover slots 0/1 + cutaway slot 0), `armWarmupShadows`; `dress` / `inspect` / `dispose` / a second `evolve` cancel; the frame hook runs the sequence after the beacon writes |
| `sprites/billboard.ts`, `tables.ts` | the per-object `glow` (`BILLBOARD.glowGain` 1.3), `setGlow`, `setShown`, `setSizeMul`, `widthM` |
| `stage/vfx.ts` | `spawnRecipe` (any recipe into the pooled emitters), `SequenceVfxRecipe` |
| `camera/rig.ts` | `inspect(aim, ms, distance?)`, `dollyShot(distance, ms)` (eases the shot distance; the battle framing's ease now has its own duration field), `shotDistance` |
| `contracts.ts`, `defaults.ts`, `index.ts` | `BattleStage.evolve`, `EvolutionRequest`, `EvolutionHandle`, `EvolutionPhase` (SPEC verbatim); `NullBattleStage.evolve` |
| `stage/wiring.ts` | the stage gets the post uniforms (`exposure`, `vignette`); the warm-up arms the beacons' shadow maps |
| `sandbox/part3.ts`, `main.ts` | `?demo=evolve&from=&to=&reduced=&wild=`; `part3.evo.{play, skip, step, state, idle}`; `__ewaSandbox.pause(on)` for deterministic frame stepping |
| `test/evolution.test.ts` | 9 tests (below) |

## Design

**E1 — timeline** (ms; reduced in brackets): `stage` 0–1100 (same) · `charge` 1100–2000 · `alternate` 2000–5600 ·
`peak` 5600–6100 [`fade` 1100–3700] · `reveal` 6100–7000 [3700–4600] · `hold` 7000–8800 [4600–6400] · `exit`
8800–9500 [6400–7100]. Total 9.5 s [7.1 s]. `skip()` before the reveal jumps to it (the skipped phases' one-shot events
never run; the build-up's motes are cleared and the burst spawns), during the reveal / hold to the exit. The clock is
real time (the hook's `dtReal`), so a hitstop or slow-mo left over from a battle never stretches it.

**E2 — the silhouettes.** Both forms are billboards from the shared pool at the same feet. `glow` mixes the lit
albedo to white and adds `glow × 1.3` white emissive: a glowing white silhouette of the card's own binary alpha at any
time of day (the hurt flash mixes only 85 % into the LIT albedo, grey at dusk). A swap is `setShown` (group visibility):
no material, program or binding change. Alternation: `showNew = frac(cycles(τ)) ≥ 0.5` with `cycles` the integral of a
linear 0.7 → 2.4 Hz ramp (5.9 cycles, 12 swaps); each incoming silhouette pops from 0.88 × to full size over 110 ms
(`setSizeMul`, ease-out). The peak holds the new silhouette still for 500 ms, which keeps the burst out of the
alternation's last second.

**E3 — WCAG 2.3.1.** Measured on the pure timeline at 1 ms: max 2.4 Hz; at most 5 swaps in any one-second window
(≥ 214 ms apart); the luminance proxy (glow × area of the shown silhouette, the new one 1.6 × larger, + 0.25 × light)
has ≤ 6 opposing changes of ≥ 10 % of its range in every 1 s window, burst included (≤ 3 flashes). Reduced: no swap
(each form shown over one span), the light never above its charge level, no pair of opposing changes in any second.

**E4 — staging.** Placement: 9 candidate spots in front of the trainer (toward the camera) and to the side by at
least half the wider card + 0.3 m (a 2.2 m-wide Briarbear hid its trainer at 0.6 m); the first scoring 0 wins
(`spotScore`: not standable +100, a footprint under it +40 / within 0.45 m +10 each, every footprint sample on the
3.5 m ground line toward the camera +2 — the collider's `blocked` / `passable`). Camera: the §10.7.4 inspector pose
(pitch −18°) via `rig.inspect(aim, 1100, max(4, 2.6 × taller height, the creature + trainer span / (0.8 × the frame
width at 1 m)))`, aimed at 0.45 × the taller height and at the middle of the span from the creature's far edge to the
trainer's outer edge (both in frame — a fixed 25 % shift put the trainer at the frame edge once the spot moved further
out); a 0.6 m dolly-in over the build-up, a 0.4 m pull-back past the start at the reveal (the whole new form, room for
the client's bottom banner); H11 crown avoidance applies as for any shot. The site (450 ms in, restored halfway
through the exit): grass inside 1.3 m (back by 2.3 m) and small props inside 1.6 m via the main arena's ground-cover
slots 0/1, merged static props within 1.9 m of a point 1 m toward the camera via the cutaway's slot 0 (first runs put
a market stall's post across the creature). A main arena still sinking after a battle is finished at once.

**E5 — light and dim.** The soft underlight is the reserved arena beacon 0 (from `createRenderer`, so the light set
never changes, C13): a warm (1, 0.92, 0.78) spot 1.15 m toward the camera, 0.2 m up, aimed at mid-height, angle 0.6,
penumbra 0.9, range 9 m, decay 2, intensity 7 × the phase level (stage 0.45 → charge 0.7 → peak 1.15 → burst 2.4 with a
70 ms rise and a 220 ms decay → hold 0.55 → 0). Its shadow camera renders `LAYERS.billboards` only while borrowed. The
world dims by the post uniforms the stage now receives: `exposure` × 0.74 and `vignette` 0.22 → 0.55, back over the
reveal (no new pass; the creature's glow is emissive, so it stays bright).

**E6 — no program at sequence time.** First sandbox runs listed 4 new programs (v + f `ShadowMaterial`, v + f
`ewa:billboard:a-000`) on the sequence's first frame. Root cause (read in `WGSLNodeBuilder.isUnfilterable`): three
0.186 compiles a texture whose min AND mag filters are Nearest as unfilterable (`textureLoad`), and the warm-up
billboard's 4 × 4 neutral set had exactly that, so the step-8 warm-up compiled a billboard program (beauty + sun shadow)
that no atlas uses (Nearest mag, trilinear min); the first atlas billboard drawn — a wild creature in play, or the
evolution in a zone without wild creatures — compiled the real one. `neutralAtlasTextures` now uses a linear min filter
(one level, nothing visible changes): boot programs 111 → 107, and with NO creature on screen before it the sequence
compiles **0 programs** (measured, `&wild=0`). Two more guards: `Stage.armWarmupShadows` (called by the wiring's warm-up
objects) makes both beacons render their shadow maps over the warm group during the two step-8 frames
(`shadow.autoUpdate` held true for `STAGE.warmShadowFrames` 2 frames, aimed from (0, 4, 4)), which also readies a
battle's beacon shadows; and while borrowed, only billboards render into beacon 0's map. Render targets 36 → 36.

**E7 — atlases.** Both billboards are acquired at the start (a billboard whose atlas is still binding stays hidden and
is re-pointed when the bind lands, §10.4.2). The stage holds 1 ms before its end until both are bound (at most 8 s);
past that, with the new form unbound, the sequence goes straight to the reveal. The client binds the new species when
the evolve prompt opens and again at the start.

**E8 — cleanup** (done or cancelled): both billboards disposed (pool live count and atlas refcounts back), beacon 0's
position, target, colour, intensity, angle, penumbra, distance, decay, `shadow.autoUpdate` and shadow-camera layer mask
restored, post exposure / vignette restored, the site restored; on cancel the VFX pool is cleared and the camera
released unless a battle's push-in owns it (`dress` comes after `pushIn` in `SceneDirector.enterBattle`). The trainer
cheers (`setEmote(id, 2)`, the `cheer` clip) 150 ms into the reveal when within 6 m; the new form plays `celebrate`
(640 ms) 420 ms in. Per frame: scalar writes on preallocated objects; the phase callback runs once per phase.

**E9 — sequence effects** (`evolutionRecipes(type, reduced)`, recipes outside the 47 `VfxId`s, spawned through
`spawnRecipe` into the same pooled emitters and material): `evolve_motes` (rising cream stars + type-coloured soft
discs from charge to peak), `evolve_converge` (stars drawn into the chest at the peak), `evolve_burst` (a soft flare
disc, a white / gold star burst at 6.5 m/s, two ring cards 1.2 → 2.4 m, rising type-coloured stars); reduced: slower
motes and `evolve_reveal` (rising stars only). Tuned on the frames: pixel-square motes read as dust (now discs and
stars), a 3 m flare + 5 m rings washed the whole frame white (now 2.4 m / 2.4 m at lower intensity), the glow's linear
fade left the creature white until the reveal's end (now ease-out over 560 ms after a 120 ms hold).

## Measured

Sandbox (`?zone=mirevale&x=2&z=8&demo=evolve`, bramblecub → briarbear, headless Chrome 154 over CDP, Intel Gen-12 iGPU,
1280 × 720, the loop paused and `frame(16.67)` stepped by hand, a screenshot every 150 ms; frames under the session's
scratchpad, see the client notes for the in-client run):

| | idle (diorama) | stage | alternate | reveal | hold | after |
|---|---|---|---|---|---|---|
| beauty + post draws | 128 | 146 | 146 | 148 | 145 | 128 |
| shadow draws | 263 | 206 | 204 | 203 | 204 | 263 |
| programs / render targets | 111 / 36 | 109 / 36 | 109 / 36 | 109 / 36 | 109 / 36 | 109 / 36 |

(the program count drops by 2 when three releases unused programs; nothing is added; these runs predate the E6 neutral
fix, after which the same run reads 107 → 105). After `done`: live billboards
1 (the wild creature) as before, exposure 1, vignette 0.22, beacon intensity 0, rig `diorama`, blend 0. Day (11:00),
night (21:30), reduced and skip runs were captured; at night the white silhouettes, the burst halo and the underlit new
form read strongly.

## Tests

`test/evolution.test.ts` (9): the two timelines (spans, totals 9.5 / 7.1 s, boundaries); WCAG (≤ 3 Hz at every
millisecond, swaps ≥ 1/6 s apart, ≤ 6 swaps and ≤ 6 opposing luminance changes per 1 s window, the peak holds the new
silhouette); reduced (one span per form, no spike, glow ≤ 0.35, ≤ 1 change per second, no burst / ring recipes);
spot scoring; the runtime on a real `Stage` (phases in order and on time to one frame, dim / light / site / cheer /
glow seen, the shake requested only on the full path, then exact restore of the beacon light snapshot, post uniforms,
mask and cutaway slots, pool live count, atlas refcounts, rig mode and camera position < 1e-6 m); the atlas gate (holds
until the bind, then charges; never bound → reveal); skip (→ reveal without the skipped phases' events, → exit);
reduced runtime (both forms dithered at once, no shake, light ≤ charge level); `dress` cancels (the battle keeps the
camera, nothing borrowed stays), a second `evolve` cancels the first. Render total: 24 files, 233 tests.

## Open

1. **The spot-shadow pass of other materials** (props, trees in the beacon's cone) is still compiled on a battle's
   first beacon-shadow frame for materials the warm group does not hold (instanced scatter); the evolution avoids it by
   rendering billboards only. Not measured for battles here.
2. **Placement uses footprints only**: a building corner or a tree crown between the camera and the spot is not part of
   the score (the camera's crown pull-in still applies). A wall right behind the trainer can fill the background.
3. The atlas billboard's programs used to compile on the first creature drawn in every session (E6, fixed by the
   filterable neutral set); a fresh-profile harness re-run would show it as fewer programs and no first-creature hitch
   (the M2 budget JSONs were not re-captured here).

---

# Part 8 — flipbooks: the animated legendaries (2026-10-06)

> **Retired 2026-12-22**, code and files (`40-pipelines.md` §40.1.8). Kept below as history.

Scope: the 10 legendaries / mythicals animated in the original game (GIF / animated WebP) and were frozen on their
frame-select page. The sprite pipeline now ships every page of each side as a flipbook (40-pipelines.md §40.1.8:
512² cells, one atlas per side, the static frame's normalisation); render plays it. SPEC: §10.4.1, §10.4.2, §10.4.5,
§10.4.6 — CHANGELOG 2026-10-06.

## Layout

| File | What |
|---|---|
| `contracts.ts` | `SpriteFrame.anim?: SpriteAnim` (`atlas`, `rects` per page, `delaysMs`, `staticFrame`) |
| `sprites/atlas.ts` | `AnimAtlasSet` (non-square grid, `width`/`height`/`cell`), `loadAnimAtlasTextures`, `chainBytesWH`, `animAtlasSetBytes` |
| `sprites/tables.ts` | `flipbookTotalMs`, `flipbookFrame(delays, total, t)` (pure, allocation-free, O(pages)), `flipbookPhase01(id)`, `BILLBOARD.dissolveCellsPerFrame` 512 |
| `sprites/billboard.ts` | `SpritePool.bindAnimAtlas`; `resolve()` prefers a bound flipbook; `CreatureBillboard` flipbook clock, page writes, faint hold, `animated` / `animFrame` / `animPaused`; per-object `dissolveCells` |
| `stage/battleStage.ts` | `sameFrame` also compares the flipbook atlas |
| `sandbox/part3.ts` | `?demo=legends` (`&species=`, `&side=back`, `&anim=0`), `?demo=battle&mine=&foe=`; the sandbox adapter maps `anim` like the client's |
| `test/flipbook.test.ts` | 9 tests (below) |

## Design

**F1 — one write per page.** A flipbook is an ordinary atlas material of the one billboard graph (`createBillboardMaterial`
on the anim atlas's textures): the per-object `rect` the static frame uses is the only thing a page changes. The
billboard's `update(dt)` (the pool's per-frame hook, `dt × timeScale`) advances a flipbook clock unless held, adds a per-id
phase (`flipbookPhase01(id) × loop`, FNV salted apart from the bob phase) and writes `rect` only when
`flipbookFrame` returns a new page — four scalars on a preallocated `Vector4`. No program, material, texture or draw call
changes while a flipbook plays; every page of a side lives in its one atlas.

**F2 — static frame first, one re-point.** `resolve(frame)` returns the flipbook material when `frame.anim.atlas` is
bound; otherwise the static path as before, and a ready static side registers a wait on the anim atlas id so the bind
landing re-points it once (`resolveWaiting` → `rebind`). The static rect is the frame-select page normalised identically
(the pipeline's shared transform), so the swap shows no jump (measured below). A descriptor without `anim` never waits.

**F3 — faint holds the page.** `animPaused` = the `faint` pose, or a `setFaint(p > 0)` not yet cleared by a pose or
`setFaint(0)` (the timeline's resync path and the evolution sequence's dissolves use `setFaint`). Hitstop needs no flag:
the pool is driven with `dt × timeScale`. Hurt flash, poses, `enter`/`exit` dissolves keep playing the flipbook.

**F4 — dissolve holes per cell.** The hole hash was `floor(uvRect × 1024)` in atlas uv — 2 texels (1/512 of the cell) on a
2048² static atlas but 3 × 2 texels (6/512 × 4/512 of the cell) on a 3072 × 2048 anim atlas. It now reads a per-object
`dissolveCells` (vec2): 1024 on static atlases and singles (unchanged), `512 / rect size` on a flipbook (1 anim texel =
1/512 of the cell). One more `userData` read in the one program; the program count is unchanged (below).

## Measured (sandbox, headless Chrome 154 over CDP, WebGPU, Intel Gen-12, 1280 × 720, loop paused, `frame(16.67)` stepped)

| Run | flipbooks off (`&anim=0`) | flipbooks on |
|---|---|---|
| `?demo=legends` (10 species, 2 rows) — draw calls (beauty + shadow) | 235 (87 + 148) | 235 (87 + 148) |
| — programs / materials | 110 / 15 | 110 / 15 |
| — sprite atlas cache (estimate) / three `texturesSize` | 468 MB / 1 034 MB | 1 529 MB / 2 808 MB |
| `?demo=battle&mine=zenryu&foe=raikitsune` — draw calls | 359 (94 + 265) | 359 (94 + 265) |
| — programs | 114 | 114 |

The billboard program has the same WGSL (vertex `7be5d308`, fragment `8e09143a` by FNV of the cache key) on a static and
an anim atlas material; the only difference in the program list is which material compiled it first (its name). A
character-skinning vertex variant differs between any two runs, flipbooks or not. An earlier battle run read 112 / 114:
compile timing, not repeatable.

- Binding the 10 species' static atlases + 20 flipbooks: 2.9 s warm. GPU per side by the cache estimate: 50 MB
  (3072 × 2048), 52 MB (2560²), 75 MB (3072²); three's `texturesSize` counts more (≈ 89 MB a side): 20 sides bound at
  once is 1.8 GB by its count, over the §50.2.2 700 MB cap — the lineup binds every legendary at once, play does not.
- Pages advance on the source delays: 125 ms pages change after 7–8 frames at 60 fps (`[0×6, 1×8, 2×…]` from page 0).
- Static ↔ flipbook alignment in the 4 m inspector (raikitsune front, `&anim=0` vs the flipbook stepped to page 0, same
  camera): same silhouette, position, size and foot line; only the texel size doubles (512 vs 1024 cell under Nearest).
- No TRAA ghost at page changes: a Laplacian sharpness measure over the creature is flat within a page (18.0–18.2,
  16.3–16.5, 15.6–15.8 for pages 0 / 1 / 2) and steps only with the content; the first frame of a page is not softer.
- Feet: across pages the paws stay on the same pixels while the body animates (no slide, no jitter).
- Battle: the player's zenryu plays its back flipbook, the foe raikitsune its front; `stage.faint(foe)` holds the foe on
  page 21 while its dissolve runs 0 → 1 and the player's advances 1 → 8; `enter` resumes it.
- Client harness (`/harness/shots?zone=galvan_route`, the real SpawnViews / BattleController; client notes Part 7):
  raikitsune as a wild spawn plays its front flipbook (pages 20 → 23 → 0 → 1 over 6 × 133 ms), then as the battle foe;
  programs 103 (boot) → 103 with the flipbook → 101 in battle.

Frame sequences: `.screenshots/anim-legends/` in the worktree (gitignored): `legends/lineup-00..05.png` +
`lineup-strip.png`, `inspect/raikitsune-00..05.png`, `align/raikitsune-static.png` / `raikitsune-anim-p0.png` /
`pair.png` / `raikitsune-f00..17.png` (1-frame steps) / `frames-strip.png` / `feet-strip.png`,
`battle/zenryu-vs-raikitsune-*.png` + `battle-grid.png`, `harness/galvan_route-raikitsune-{wild,battle}-*.png` +
`harness-grid.png`.

## Tests

`test/flipbook.test.ts` (9): timing from the delays incl. per-page delays, loop, negative / degenerate time; the phase
(deterministic, spread over the pages); the static frame until the anim atlas lands then one re-point, one material per
anim atlas shared by two creatures, `dissolveCells` 3072 × 2048 per uv; 600 frames at 60 fps — every page equals
`flipbookFrame(t + phase)`, all 24 pages seen, 79–81 rect writes over 10 s (one per page change), never a material
switch, two ids out of step; faint pose / `setFaint` hold, `enter` / `setFaint(0)` resume, hitstop (`dt 0`) holds, hurt
keeps playing; `setFacing` to a side whose flipbook is not bound shows its static rect, then re-points; a still creature
never animates; 20 flipbooks × 3000 frames grow the heap ≤ 64 KB between forced GCs; the anim atlas texture contract
(4 levels, Nearest mag, trilinear min, no generated mips, half-res normal, byte estimate). Render total: 25 files, 243
tests.

## Open

1. **GPU memory.** A flipbook side costs 1.5–2.4 static atlases of GPU memory; the client binds both sides with the static
   atlas and (pre-existing) never releases an atlas, so a session that meets many legendaries — or a party of several —
   accumulates 100–150 MB per species. Follow-up: bind the side being shown and release flipbooks no billboard uses
   (the `AtlasCache` already disposes at refs = users = 0).
2. **Inspector magnification**: at 4 m the flipbook's 512 cell is magnified ≈ 2× the static cell's texels (Nearest, hard
   texels); a 1024 flipbook would cost ≈ 4× the bytes.
3. The sandbox lineup binds all 10 legendaries at once and trips the `texturesSize` cap; it is a stress view, not play.

---

# Phase A interiors (2026-10-06)

Content places one **pocket** per town building (a roofless walled hall in the zone's own outer band, reached by door
warps; `@ewa/content` `interiors.ts`). Render draws it from `ZoneSpec.interiors` (`InteriorSpec[]`, contracts.ts) and
exposes `ZoneHandle.interiors` (`InteriorsHandle`).

## Layout

- `zone/generators/interiors.ts` — `buildInterior(spec, deps)`: the per-pocket group, the theme kits
  (`themeKit`, `interiorSurfaces`), props / internal walls / gates / switches by kind, the canopy and rim.
- `zone/interiors.ts` — `InteriorSystem` (the `InteriorsHandle`): visibility, wall drops, gate / switch eases.
- `zone/layout.ts` — `PocketRect`, `pocketRects`, `inPocket`; `createSplatContext(…, interiors)`; `splatAt` paves.
- `zone/builder.ts` — step 6b (pockets after the static props, before scatter; their geometries are recorded in that
  order, so the 9 town digests changed), scatter rejection, `warpRooms` skips arrivals inside a pocket,
  `zoneSurfaces` adds the pockets' surfaces (+ the doorway surface when the zone has buildings), the canopy LODs join
  the building LOD list, `updateLod` steps the interior eases, and `scatterInstances()` (tests / audit).
- `generators/buildings.ts` — doors stand open: a dark doorway (`DOORWAY_SURFACE` = `lantern_metal`, a shared
  surface) 1.3 m deep with dark reveals, the leaf (both leaves of a gym arch) swung 100° in; lod1's door slab is dark.
- `camera/rig.ts` — `setYawBase(deg | null)` (eases like a heading turn; the heading index is kept), `yawBaseDeg`,
  `headingYaw(h, baseDeg = YAW_BASE)` (additive optional parameter). `defaults.ts` — `BasicDioramaRig.setYawBase` and a
  `dioramaYaw` getter; `NullBattleStage.dress` takes the 4th parameter.
- `stage/battleStage.ts` — `dress(at, terrain, participants, hall?)`, `fitCentre`, `inHall`, `trainerSpot(side, out)`,
  `hallBounds`, the `STAGE` hall numbers.

## Design / deviations

1. **One group per pocket** `ewa:interior:<id>` at the local origin (`rotation.y = yaw` reproduces content's
   `toWorld`, y = `floorY`): `:hall` (hidden until `setActive`), `:canopy` (a `THREE.LOD`, hidden while active),
   `:rim` (always shown). Hall children: `:wall:back|front|left|right` (each its own mesh, origin on the floor, so
   `setView` is a `scale.y` to 0.5 / 2.4), `:floor` (slab top 3 cm over `floorY`, border, runner, an inlaid ring at
   each room arena — it hides under the battle ring's curb), `:static` (inner walls + tall props, casting),
   `:dressing` (small props + switch bases, no shadow), `:water` (channels, the library water graph's `depthBelow`),
   `:gate:<id>` holders, `:switch:<id>` holders (`:pivot` → `:moving`, `:glow`).
2. **Floor paving.** `splatAt`'s plaza field is positive inside floor + wall (crisp edge), so the terrain under a hall
   is the zone's plaza stone; the per-theme look comes from the hall's own floor slab (the terrain has only 4 layers
   per zone). The arena ring is seated on `floorY` (collider), 3 cm under the slab top — the ring top (6 cm) still
   sits proud of it.
3. **Themes** use only the theme biome's row + the shared row (gym themes: that biome's generator set; league: the
   capital set; shop / healer / house: the zone's own set). Gym theme = the town's biome in every town, so a zone binds
   almost nothing new (Mirevale stays ≤ 32 materials; sandbox programs 105 with or without pockets at the same view).
   No per-pocket material: switch "on" glows and lava are library emissive surfaces shown by `visible`; gates /
   switches / walls move by transform. Every live call is transform / visibility only (tested).
4. **Furniture solids.** Content lists solid furniture twice (a `wall` / `counter` rect and a prop). A rect holding
   exactly one prop at its centre draws nothing (the prop draws it, sized to the rect); a rect holding several props
   (shop shelves, healer cabinets) gets a low back counter under them; an empty `wall` rect is a 2 m partition.
5. **Gates**: hedge / boulder slide aside along their long axis toward the hall's centre line (into the wall beside
   them; boulders roll), the rest sink into the floor; fully open = hidden. Gates and switch moving parts cast no
   shadow (draw budget). **Switches** face the hall's centre line when beside a side wall, else the door.
6. **Canopy** (outside view): a knoll mesh over the whole footprint (smooth grid, the zone's ground layer, blending
   into the terrain at the footprint edge, 2.7 m over the floor inside the walls), crowned with the zone's first leafy
   tree kind every ~3.6 m and packed with bushes of the same leaf surface (no extra draw); barren biomes (cinder,
   marrow, shrine, rift: dead trees only) get a crag of big stones. Three LOD tiers (0 / 40 / 90 m like buildings);
   crowns cast at lod0 only, the knoll never. The rim (bushes or stones 1 m outside the walls in the screen band)
   stays when inside, so the hall reads as a clearing. Canopy trees register no crowns on the collider (the
   battle-camera crown avoidance would also fire inside the active hall).
7. **Scatter**: no instance of any kind whose centre lies inside a pocket's outer footprint (content's drop rule,
   `inFootprint`, no padding — trees / willows / rocks also skip their collider footprint). Hand-placed props and
   lights are avoided by content's placement.
8. **Collider**: the 4 outer walls and every solid internal wall (not channel / chasm) are registered with
   `addFootprint` (+ capsule radius), like buildings; walkability is the heightfield's. Gates are client blockers.
9. **Battle in a hall**: with `hall`, the ring centre is pulled in (per hall axis, the interval that keeps the ring +
   curb and both trainer slots ±4.45 m along the battle axis on the floor; an axis too short takes the middle), the
   rope posts shrink to ≥ 0.92 of their radius or the ones still outside hide (with the ropes), each pylon walks in
   along its bearing to ≥ 4.05 m or hides (its light stays at the pulled position), spectators step in to ≥ 4.9 m or
   are not spawned. All transforms / visibility; an open-ground `dress` restores the full dressing. The stage reads
   `rig.dioramaYaw`, so with `setYawBase(hall axis)` the battle axis runs along the hall (tested). Ground-cover
   masking is unchanged (masks are still written at the centre; a paved floor simply has no scatter under it).
   `trainerSpot(side, out)` gives the trainer positions on the (possibly pulled-in) centre — the client stages
   trainers from its own battle frame; if the centre moved they should read `trainerSpot` / `arenaCenter`. For every
   shipped hall arena the centre does not move (gym chamber 20 × 15, league chambers 20 × 14).
10. **Draw budget**: a first cut cost ~130 draws in the gym (410 > cap 400 in the sandbox); walls became
    single-surface (coping / plinth / pilasters in the wall surface), small dressing / gates / switch parts / rim
    stopped casting: the Mirevale gym interior view now reads 323 draws (caps ok). The `?demo=battle` scene is over
    the 400 cap with or without pockets (476 on open ground → 515 in the gym hall, same arena position).

## Sandbox

`?zone=mirevale&interior=mirevale.gym` (setActive + setYawBase(hall axis) + setView, focus on the floor centre;
`&at=arena` focuses the first room's arena, `&open=1` opens every gate, `&on=1` throws every switch);
`&demo=battle&interior=…&at=arena` dresses the battle at that arena with the room's `HallBounds`;
`&interiors=0` builds the zone without pockets (A/B). The sandbox's specs come from the client adapter
(`zoneSpecFor`), which already fills `interiors` (`interiorSpecsFor`).

## Tests

`test/interiors.test.ts` (10): every pocket of the 9 towns builds (4 walls, inner solids = spec walls, gates,
switches with hidden glows, canopy LOD 3, rim, footprints; all 12 themes); live controls change no geometry /
material / graph; a shown + rendered hall unloads to the mock-GPU baseline; 0 scatter centred in a footprint and
paved floors (mirevale, cinderhold, saltmourn); `dress(…, hall)` at every hall arena × 4 headings keeps ring, trainer
slots, visible posts / pylons, spectators on the floor, a too-small hall pulls in / hides, open ground restores;
`setYawBase` on both rigs. `zone-helpers.realSpec` now carries `interiors` (and accepts any `ZoneId`). Existing tests
needed no change (none pins a town digest).

## Open

1. Inner walls of the active hall never drop (only the outer walls do); ≤ 2 m, they hide a strip of floor behind
   them at the diorama pitch.
2. Canopy knoll edges read as a faceted ramp from close up; the outside of a pocket is mostly seen from 20–34 m.
3. The rim / canopy of the active pocket do not react to `setView` (rim bushes are ≤ 1.5 m and 1 m outside the
   walls, so they do not cover the floor at the diorama pitch).

## Phase D4 — shiny sparkle + burst (2026-10-06)

- `SpriteDescriptor.isShiny?` (additive). No new per-object field: `paletteFor(variant, isAlpha, out, isShiny = false)`
  writes `alphaGlow = (isAlpha ? 1 : 0) + (isShiny ? BILLBOARD.shinyGlow (2) : 0)`; the billboard graph decodes
  `shinyOn = step(1.5, glow)`, `alphaOn = glow − 2·shinyOn` (the alpha shimmer keeps reading 0/1) and adds a sparkle:
  twinkle cells (`sparkleCells 14`) re-hashed `sparkleRate 5`×/s, the top `sparkleDensity 6 %` lit at `sparkleGain 2.4` ×
  warm white, masked by the sprite alpha. Same material per atlas (no new program).
- `CreatureBillboard.setVariant(v, isAlpha, isShiny = current)` — the old two-argument call keeps the shiny state;
  `BattleStage.setBattler` passes `desc.isShiny`.
- VFX: `shiny_sparkle` (orbiting gold stars + one card flash, 30 particles) — `VFX_SHINY_IDS`, `VFX_IDS` is 48
  (`stage.test.ts` updated). Not verified on a GPU in this phase (node tests only).

## Phase D6 — doubles on the battle stage (2026-10-06)

- `battlerSlot` / `Stage.layoutSide` already spread `count` battlers per side; no placement change was needed. Doubles
  feet stand hypot(2.75, 0.9) ≈ 2.89 m from the ring centre; with `STAGE.battlerFootR` 0.55 m (new; the size-1 contact
  decal / 2) every foot disc is on the 3.5 m ring top. Each side's position 0 is on its own left (point-symmetric).
- `fitCentre` now lists the four doubles foot discs (radius `battlerFootR` + margin) in its need set. They are inside the
  4.0 m ring-fit disc, so no centre moves today (existing hall tests unchanged); the entries keep the guarantee if the
  ring or `SLOT_SPACING` changes.
- `layoutSide` takes `count` from the highest slot a side holds: removing slot 1 re-centres slot 0 (singles look). The
  client never clears a doubles position mid-battle (a battler fainted with no bench stays, fainted, on its slot).
- VFX anchors / cue targets / `projectBattler` / `syncFrom` were already keyed per ref; verified for all four refs.
- `contracts.ts`: `setBattler` comment says "the active refs get sharp" (not "the two").
- Tests: `test/doubles.test.ts` (3) — distinct, mirrored, in-ring feet for several yaws + singles unchanged; four foot
  discs on a narrow hall's floor after `fitCentre` (hall yaw 0 / 90° / 0.6 rad, axis along / across); a live `Stage` with
  four billboards (facing, sharp, ring top, VFX anchors for ally → ally, `impact_crit` hurts only its target).

## Phase D8 / D10 — surf mode, water ride, obstacles (2026-10-06)

- **Collider.** `passable(x, z, surf = false)` = `(walkable || (surf && water)) && !blocker`; `onWater` (water && !walkable);
  `waterLevel` from a lazily built per-sample level grid (`waterBodies(h, labels)` — the new optional `labels` out-param,
  same bodies, same order); `surfaceY` = max(level, terrain) on open water, else `sample`; `nearestPassable(…, surf)`.
  Lava: render cannot tell it from a pond, so the client never passes `surf` in a cinder zone.
- **Solver.** `resolveMoveInto(…, surf = false)` / `resolveMove(…, surf)`: heights from `surfaceY` in surf mode, the slope
  limit skipped on open water (the level is flat), the result's `y` is the surface.
- **Actors.** `setGround(sampler, water?)`; the wiring passes `surfaceY` / `onWater` when the ground has them
  (`StageGround.surfaceY?/onWater?`). On open water the feet stand flat on the level, the contact decal collapses and a
  second instanced mesh (`ewa:surf-ripples`, the decal plane geometry shared) draws `createRippleMaterial`: two rings
  expanding at 0.7 Hz and fading, additive-ish white, its own `ewaRippleTime` uniform advanced in `update`, class
  'decal'. +1 program (the open shader-program overage is unchanged otherwise). `onWater(id)` for tests / audio.
- **Obstacles.** `ZoneSpec.obstacles?` → `buildObstacles`: each obstacle its own object under the zone root (never merged
  into the chunk props): a tree is the biome's first scatter tree at `OBSTACLE_TREE_SCALE` 0.55 plus a hidden stump; a
  boulder a 1.15 m `buildRock`. Library materials only; every geometry recorded (digest + disposal). `ZoneHandle.obstacles`
  (`ObstaclesHandle`: `ids`, `setCleared`, `isCleared`). No collider footprint / crown is registered for them (movement
  is content's stamp; the battle camera's occluder scoring ignores them — a small tree, acceptable).
- Tests: `test/world-systems.test.ts` (5).

## Phase E3 — audit blockers and render open items (2026-10-06)

Measurement setup: the render sandbox on a private port (`EWA_SANDBOX_NO_HMR=1`, `?zone=mirevale`) and the client capture harness (`harness:shots`, 1440 × 900), in headless Chrome 154 over CDP on the Intel UHD (Gen-12) iGPU.

Another agent's art pass (density, daycycle, grain) was in the tree during both the before and after runs. Draw-call and frame-time deltas between those runs are therefore not attributable to this phase; program counts are.

### The neighbour skirt (audit M2-link-east-1)

**Data.** `ZoneSpec.neighbours?: Partial<Record<Dir, NeighbourSpec>>` (contracts.ts). A `NeighbourSpec` is a subset of the neighbour's own spec, in its own frame: id, layout, seed, heightfield, plan, buildings and interiors. It adds `edge`, the neighbour's playable-edge point on the shared link.

**Placement.** `zone/builder.ts` `neighbourFields(spec)` lays the neighbour's edge point on `edges[side]`. For mirevale e ↔ mire_route w that is d = (168, 0). It offsets the neighbour's heights so the two link points meet, and builds the neighbour's splat context from its layout plan (`layoutOf` + `createSplatContext`).

**Terrain** (`terrain/mesh.ts`):
- `skirtHeightFn` blends the generic hills toward the neighbour's terrain with `neighbourWeight`:
  - The neighbour's heights take over over the first 20 m past the field edge.
  - They fade back into the hills over the 16 m inside the neighbour field's own boundary, so there is no cliff where that field ends.
- `buildSkirt` mixes the neighbour's plaza, path and detail layer fields into the skirt vertices. They fade in over 3 m, starting 2 m inside the edge, so the neighbour's road is close to full width where this zone's road stops (mirevale's road ends at (80, 0)).
- `skirtClearFn` keeps the skirt treeline and rocks 4 m off the neighbour's roads and plaza.

**Cost.** No new material, mesh or program: the skirt's existing 32 m segments gain a path-layer group where the road crosses them. Sandbox at (92, 0), zoom 2, reduced effects: draws 129 → 131; materials 18 and programs 97 in both. Without `neighbours`, the spec, the skirt and the digest are unchanged. With them the digest changes and is deterministic (test).

**Shots:**
- `sk0-h1` / `sk1-h1` (mirevale (92, 0), heading 1, zoom 2) are the sandbox A/B. Without neighbours: hills and trees. With them: mire_route's road continues through its own terrain.
- `junc-h1` / `junc-h3` (zoom 0 at (80, 0)) show the join:
  - The two roads meet with a lateral jog of about 1–2 m.
  - The road edge is polygonal at the skirt's 2 m grid.
  - The straight seam between mirevale's worn-ground margin and the skirt grass predates this phase.
- The §50.6.1 shot-6 frame at (58, 0), zoom 1, ends at about x = 80, where the skirt starts. It therefore shows the edge of mirevale's field, not the skirt. The audit answer records this.

**Client.** `withNeighbours(zoneSpecFor(z, h), z)` in the SceneDirector, the harness and the sandbox (`&neighbours=0` for A/B). `zoneSpecFor` and its snapshot are unchanged.

**Test.** `test/neighbour-skirt.test.ts` (5):
- the join, continuity at the field edge, the neighbour's heights past the blend band, and the rim fade;
- skirt scatter off the road;
- a built mirevale: path triangles in the east skirt only when neighbours are passed, no skirt tree on the neighbour's road, and a deterministic digest.

### Handover keep and the phase-5 prefetch (prerequisites for handover-hitch)

- `Renderer.prepareHandover(next)` (`ZoneSystem.prepareHandover`) makes the next zone's surfaces the `nextKeep` of the old zone's dispose. Shared texture sets stay resident instead of being evicted and transcoded again. The SceneDirector calls it when a zone is loaded at the time `loadZone` runs.
- `MaterialLibrary.prefetch(ids)` (optional addition) fetches the `field` files of non-resident surfaces into the HTTP cache, one at a time at `priority: 'low'`, with no transcode and no GPU memory. It is used by the client's `scene/prefetch.ts`.

### Programs over the cap after dusk (render Part 6 Open 1, audit M2-gym-dusk-8)

**The light set is not the cause.** In the sandbox, at the spawn and at the gym, noon → dusk → night leaves programs at 107. The rig never toggles `visible` or `castShadow`, so the light set does not change with the time of day.

**What the harness shows** (`programNames()` diff): spawn-noon full 109 → reduced 101 → full 113 → mask 109 → **full 140**. The 31 added programs are lit scene variants of every visible material: cobble, dirt, bark, leaf, lichen, plaster, timber, character, decal, ripple and `ShadowMaterial`.

**Cause.** The harness's mask variant swapped the pipeline output to `mask.y` through the scene pass's texture node. That re-rendered the scene pass without TRAA (no velocity projection, Part 4 H4 fact c) at another render-call depth. The result was a second render object, with the TRAA-less program, for every visible object, and it stayed alive for the rest of the session. The shot order put the first full frame after a mask variant at gym-dusk, which is why it looked like "after dusk".

**Fix**, in the client harness: `drawMask` / `drawOutput` sample `scenePass.getTexture('mask' | 'output')` as plain textures. They show the last full frame and render no scene. The game itself always has TRAA in its graph, and no setting turns it off.

**Result.** `harness:shots` on mirevale (spawn-noon, gym-dusk, lamps-night, link-east × full / reduced / mask): programs **109 / 144 / 144 / 144 → 109 / 113 / 113 / 113**, reduced 132 → 101. Peak 144 → 113, against the 128 cap.

**What remains.** +2 programs in the sandbox (+4 in the harness) after the first full → reduced → full. This is bounded and does not grow on further toggles. It is one extra vertex program per small instanced mesh (the character decal, the surf ripple) for the second render context that a graph without DOF creates; the mesh's uniform-array name carries a per-build id (header table C21).

The task's hypothesis, "warm night variants in `compilePlan.ts`", was not needed: there is no night variant to warm.

### +2 programs after unload (Part 5 Open 1)

**Cause**, confirmed by program name: a zone's compile re-keys the warm objects and the persistent arena to its light set, and after the dispose nothing renders them. After a Mirevale unload, against the step-8 baseline, the extra programs are the warm quads `dirt`, `glass_warm`, `mist_glass` plus `character-decal` and `surf-ripple`; `grove_moss` and `plaster` are missing.

**Fix:** `renderer.ts` `scheduleWarmRekey`, called from the zone handle's dispose wrapper. Unless a `loadZone` starts in the same task, the warm group and the persistent objects are compiled in the background against the zone-less light set, which is the boot's set. A handover is the exception: the next compile re-keys them, and the pending run is cancelled. `compileIdle()` covers the background compile.

**Result.** Mirevale load → unload: programs **+2 right after `dispose()`, ±0 after `compileIdle()`**. The name diff against the baseline is empty. Geometries, textures, render targets and attributes are ±0. The sandbox's `leakCycle` now awaits `compileIdle()` after each unload. SPEC §10.5.9 is amended so the programs assertion is read after `compileIdle()`.

### DOF speckle (Part 4 Open 6 / Part 6 Open 3): deferred

**Where it comes from.** three 0.186's `DepthOfFieldNode` samples no noise. The speckle comes from its `blur16` near/far pass, a 16-tap max filter over the 64-tap bokeh result (`maxVal = max(tap.rgb, maxVal)`). That pass turns an isolated bright texel inside a large circle of confusion (a specular glint, a rim pixel) into a hard bright cluster. DOF runs after TRAA (§10.8.1), so nothing resolves the cluster over time. It shows only on out-of-focus faces in the 4 m inspector close-ups; at the diorama distances (20–34 m) the circle of confusion is small.

**Why deferred.** The fix is a custom DOF node: a weighted gather with per-tap depth weighting instead of the max pass. Part 4 Open 6 (the gather leak) needs the same node. It needs inspector A/B shots to judge, and it lands in `post/pipeline.ts`, which the art pass was rewriting during this phase for the grain node. It is deferred to the next post-stack pass together with the gather leak.

## Phase E6 — GPU device lost (2026-10-06)

**Detection.** `createRenderer` subscribes `watchDeviceLost(device, …)` right after step 3, before the warm-up. Two cases are ignored: the `'destroyed'` loss that our own `dispose()` causes, and anything after `dispose()`.

**On a loss**, `handleDeviceLost` runs once:
- sets `Renderer.deviceLost = { reason, message }` and three's `_isDeviceLost`;
- makes every later `frame()` return at once;
- calls `RendererOptions.onDeviceLost(info)`.

A lost renderer is not revived. Its owner disposes it and creates a new one; in the client that is World3D, `scene/deviceRecovery.ts`. three's own handler still logs its error. The WebGL2 fallback has no device-lost path; a lost WebGL context is out of scope.

**Test.** `test/device-lost.test.ts` (5), with a fake device whose `lost` promise the test resolves:
- one callback, with reason and message;
- `'destroyed'` is ignored;
- a loss after dispose is ignored;
- missing fields get defaults;
- no subscription when there is no `lost` promise.

**Not reproduced on a real GPU.** Chrome offers no scripted device loss short of `chrome://gpucrash`.

---

# Phase E1–E2 — density pass, M3 shot set, the re-landed art pass (2026-10-06)

User decision: "All towns as good as Mirevale; re-land the art pass; close audit blockers". The audit blockers (E3/E6:
neighbour skirt, compile plan, device loss) ran in parallel in the same tree and are described in their own sections.

## E1.1 — the 21-zone re-measure (before)

Sandbox (`vite --config vite.sandbox.config.ts --port 5186`, `EWA_SANDBOX_NO_HMR=1`), headless Chrome 154 over CDP,
Intel UHD (Gen-12LP), 1440×900, `?zone=<id>&t=10`, rig heading 0 / zoom 1 at `ZoneDef.spawn`, after `compileIdle`.
The script and PNGs live in the session scratchpad (`phaseE/smoke.mjs`, `phaseE/before/*.png`, `phaseE/after/*.png`),
not in the repo. The old note "towns other than Mirevale show no buildings from spawn" is still true; commit `33a852e`
did not change it. **Every town but Mirevale spawns at (−50, 0)** (content `ZoneDef.spawn`, the west road entry), 14 m
inside the 64 m walkable edge and 50 m from the plaza. The nearest house is 22–29 m away, outside the 26 m frame (≈ ±10 m
wide at the focus). Mirevale spawns on its plaza at (0, 6). Routes spawn at (−92, 0) on the road; story zones on their
approach. From spawn, towns and routes read as a road through sparse grass tufts (bright green even in cinder, marrow
and salt), barren biomes as bare ground, and story zones as an empty floor. No plaza set-piece can be in frame from
(−50, 0): the top frustum edge meets the ground ≈ 10 m past the focus. Render cannot move a spawn, a building or a
solid prop.

The re-landed lighting (E2) went into the tree while the before-run was going, so the before shots from `cinderhold` on
already carry it. The density is unaffected.

## E1.2 — the dressing pass (`zone/generators/dressing.ts`, wired in `zone/builder.ts`)

Content owns every solid. Its plan stamps the server's heightfield, and client `footprints.test.ts` asserts that the
builder's collider footprints equal content's. So the pass only adds what changes nothing a player can walk on:

1. **Verge clusters** (`vergeClusters`). Along every road and lane centreline, every 1.4 m and on each side (door
   paths at half the rate), a cluster is placed with probability `vergeRate` (0.70–0.85) × a 0..1 noise. It sits
   1.0–3.6 m past the edge and holds 1–2 bushes, 1–4 tufts, a flower patch and 1–3 small stones. Keep-clear:
   `scatterClear` (plaza, roads including door paths, buildings + 1 m, authored points + 1.5 m, water, set-piece,
   grass patches), plus pockets, hand-placed props, light posts and D10 obstacles.
2. **Rock clusters** (`rockClusters`): 1–6 small stones and 3 tufts round each big `rock_a` (scale > 0.8).
3. **Scree and shards** (`screeClusters`). Banded clusters of 3–7 small stones everywhere (0.002–0.032 per m²).
   Crystal-shard clusters (`buildShard`, the set's `props.crystal`) in shrine (0.012) and rift (0.014) only (marrow
   had 0.005 in the first cut; it bound `gypsum_crystal` as a new material in marrowdig / deepcut, so it was dropped). This is the one new scatter kind, `crystal_shard`: 3 tiers, no shadow, cover class small, so the arena
   clears it.
4. **Bushes for every green-ish biome.** `DressingStyle.bush` / `bushDensity` apply to sets without `bushLeaf`:
   `tall_grass` clumps in salt, cinder and marrow; `pine_needle` in storm and forge. They are not written into
   `BiomeSet.bushLeaf`, because the interiors' `foliageOf` and hand-placed `bush` props would change.
5. **Tuft tints per biome** (`grassTints`, replacing the builder's `GRASS_TINTS`). Dry and ashen bushes take them too.
6. **House skirts** (`skirtPlacements`, `buildSkirtItem`). 2–4 items per wall side: flower box, firewood stack, sacks,
   pot, keg, small crate. Each is centred `depth/2 + 0.02` m from the wall and at most `SKIRT_DEPTH_M` 0.46 m deep, so
   it stays inside the 0.47 m collider pad. None within 1.6 m of the door's centre line, none at a gym, none within
   0.9 m of a hand-placed prop or light. Merged into the per-chunk non-casting prop meshes.
7. **A boundary for every town biome** (`boundaryPieces`, `dressBoundary`). Runs of ≈ 2.8 m fill the stretches
   between 7.6 m road gaps at `half − 16 + 1.2`, outside the walkable square (tested on all 9 towns). A gate pier
   stands either side of each gap. The run is a dry-stone wall in grove, forge and capital (the old ~1 m blocks, laid
   inside each run), a post-and-rail fence in salt and vesper (it was a row of bare posts), or a boulder dyke in
   cinder, storm, marrow and sky (they had no boundary before). Rocks keep 1.7 m off the piers.

Everything binds only surfaces the set already binds. Instances go into the existing kinds (`bush`, `flower_patch`,
`grass_tuft`, `rock_b`), so the pass adds no draw call except `crystal_shard`. Every zone digest changes (no test pins
one). Test: `test/dressing.test.ts` covers the styles, skirt depth / door / gym rules, cover keep-clear on 4 zones, the
boundary outside the walkable square with its gaps, and determinism.

Spawn-view counts from the sandbox smoke, before → after. Beauty = draws − shadow-map draws. E3's neighbour skirt
landed in the tree during the run and accounts for the mire_route beauty +26 and the route materials +1.

| Zone | beauty draws | shadow draws | triangles | materials | programs |
|---|---|---|---|---|---|
| `mirevale` | 100 → 119 | 259 → 234 | 561k → 579k | 18 → 18 | 107 → 107 |
| `mire_route` | 89 → 115 | 78 → 74 | 841k → 882k | 13 → 14 | 107 → 107 |
| `cinderhold` | 70 → 78 | 81 → 108 | 320k → 658k | 18 → 18 | 99 → 101 |
| `ash_route` | 66 → 69 | 32 → 40 | 309k → 550k | 10 → 11 | 99 → 101 |
| `saltmourn` | 74 → 81 | 122 → 139 | 326k → 436k | 18 → 18 | 103 → 103 |
| `tide_route` | 75 → 78 | 34 → 42 | 302k → 411k | 10 → 11 | 101 → 101 |
| `stormrook` | 72 → 81 | 76 → 101 | 352k → 597k | 18 → 18 | 103 → 103 |
| `galvan_route` | 72 → 75 | 27 → 35 | 379k → 524k | 12 → 12 | 103 → 103 |
| `marrowdig` | 83 → 92 | 123 → 148 | 401k → 757k | 15 → 16 | 99 → 101 |
| `deepcut_route` | 73 → 79 | 24 → 32 | 276k → 505k | 7 → 9 | 97 → 99 |
| `vesperveil` | 84 → 89 | 113 → 118 | 459k → 533k | 17 → 17 | 101 → 101 |
| `hollow_route` | 76 → 76 | 41 → 41 | 591k → 657k | 9 → 10 | 101 → 101 |
| `forgewall` | 78 → 83 | 114 → 122 | 371k → 507k | 19 → 19 | 103 → 103 |
| `siege_route` | 72 → 75 | 34 → 42 | 322k → 461k | 9 → 10 | 103 → 103 |
| `skyrend` | 77 → 84 | 119 → 132 | 431k → 628k | 18 → 18 | 105 → 105 |
| `ascent_route` | 77 → 77 | 35 → 35 | 392k → 487k | 11 → 11 | 103 → 103 |
| `solenne` | 90 → 93 | 159 → 159 | 513k → 576k | 20 → 20 | 107 → 107 |
| `eclipse_shrine` | 56 → 58 | 16 → 16 | 287k → 671k | 6 → 6 | 99 → 99 |
| `umbral_observatory` | 63 → 63 | 40 → 40 | 400k → 455k | 10 → 10 | 101 → 101 |
| `celestial_spire` | 55 → 57 | 16 → 16 | 252k → 604k | 6 → 6 | 99 → 99 |
| `the_rift` | 70 → 72 | 16 → 16 | 272k → 682k | 5 → 5 | 95 → 97 |

The +2 programs in cinder, marrow, deepcut and ash are the casting `tall_grass` bush: beauty and shadow variants of
the instanced card graph. The total stays ≤ 128. The `harness:budget --set M3` numbers for all 21 zones are in
`.design/audits/M3-render-audit.md`.

## E1.3 — the M3 shot set (client harness)

- `shotTable.ts` `shotsForZone(zone, set)`: `M2` keeps the §50.6.1 table's own zones; any other set gives every zone
  all six rows.
- `anchors.ts`: `resolveAnchor = tableAnchor ?? fallbackAnchor`. The fallback rules are in §50.6.1 as amended
  2026-10-06; a fallback's sidecar `rule` starts with `fallback:`.
- `stage.ts` takes `anchor.heading.rig`, so a link-east fallback looks at its own edge.
- `harness:shots` and `harness:budget` take `--set` (page `?set=`).
- Test: `harness-anchors.test.ts` — all 21 zones resolve six walkable anchors; the slice's M3 anchors equal its M2
  anchors.
- M3 budget JSON goes to `.screenshots/budget/M3/<zone>.json` (+ `.dump.json`); M3 shots go to
  `.screenshots/audit/M3/<zone>/`.

## E2 — the art pass, re-landed

`git diff a6606df^ HEAD` was empty for `lighting/`, `zone/palettes.ts` and `post/`. So `lighting/daycycle.ts`,
`lighting/fog.ts`, `lighting/rig.ts`, `zone/palettes.ts` and the new `post/grain.ts` were taken from `aa19fa1` as they
were, with two edits: amendment dates moved to 2026-10-06, and `GrainNode`'s `static override get type` lost its
`override`, which @types/three 0.186 rejects on a static. `camera/rig.ts` was never part of those commits (they touched
`lighting/rig.ts`), so Phase A's `setYawBase` is untouched. New wiring: `post/pipeline.ts` calls `grain(…)` instead of
three's `film(…)`, with `POST_PARAMS.grain` 0.052.

What the pass changes:
- Sun path: sunrise 0.17, sunset 0.83, so t 0.80 is golden hour with the sun 10° up.
- The moon has its own path: 40° up at midnight, ≥ 110° from noon's shadows, intensity 0.30 so it casts.
- The §10.3.5 table: a warm key over a cool, low fill. The `hemi` column is 0.06–0.09 over hemisphere colours
  normalised to a unit sky; noon env is 0.45.
- `daylight` comes from the sun's elevation, not the keyframe intensity.
- Golden hours tint the fog toward the key colour.
- Fog has a 15 m clear zone and density 0.00486: 5.2 % at the 26 m focus.
- Grain is zero-mean and luminance-weighted.

Behaviour kept: interiors and the hall camera (no lighting hook), the doubles stage, the shiny glow, the surf ripple and
weather. Weather multipliers still apply: `envMul` scales the fill, and the fog density multiplier divides `fogStart`.
Tests updated: `daycycle.test.ts`, `lighting.test.ts`, `post-graph.test.ts`, `stats-dispose.test.ts`.

## Open — honest assessment

- From the town spawns the frame is still mostly road and ground with verge cover: richer than before, not Mirevale.
  The fix that would make every town read like Mirevale belongs to content: a spawn on or beside the plaza (as in
  Mirevale), or solid props and trees along the entry street in `planProps`. The heightfield, the server and the
  progression walker change with it. Not done here, because another agent's walker reads the same content.
- Tufts are still the crossed-card "X" clumps, and the `tall_grass` bushes in salt read as big tufts (cinder and
  marrow lost theirs after the first M3 shots: green clumps on ash and canyon sand read wrong).
- Shrine scree uses `eclipse_stone` on an `eclipse_stone` floor and nearly vanishes; only the shards read.
- House skirts are low and small, because they must fit the 0.47 m pad. They read at zoom 0 and barely at the default
  stop.

## Also in this phase

- **Interior rugs** (live report, Solenne league foyer at dusk: the `rug` read as a flat white slab — 4.2 × 2.8 m of
  the `sun_marble` runner). `generators/interiors.ts`: `ThemeKit.rug`, a muted non-card surface the theme already binds
  (`ThemeRow.rug`: grove `thatch`, forge `charred_timber`, sky `dragon_scale_tile`, league `grove_moss`; else the
  row's runner; shop / healer / house: the zone's cloth, else its wood — never an alpha card, the cloth surfaces are
  banner / sail / flag cards). The rug is 2.4 × 1.6 m before the prop scale, with a trim border, two inner bands and
  end fringes. Verified in the sandbox (`?zone=solenne&interior=solenne.league&x=51&z=-7`). Commit `5611ede`.
- **Harness battle script** (`client/src/harness/battleScript.ts`): the lead's first damaging move first (the M2
  choice), then the others weakest first; the wild level raised by 2 up to +10, then lowered to 6 / 4 / 2; last resort
  a turn 2 with only a move used. Needed for the M3 battle shots of vesperveil / hollow / forgewall / siege.
- **M3 measurements**: budget JSON `.screenshots/budget/M3/<zone>.json` + `.dump.json`, shots
  `.screenshots/audit/M3/<zone>/`; both untracked by design until committed with the audit.

## PROGRESS (resume point after a restart)

- Done (2026-10-06 13:35 UTC): E2 code + spec + tests; E1 dressing + spec + tests; harness M3 set; all 21 budgets on
  the 12:10 bundle (0 count violations; `audit:assets` 17/17 except `lights.housing` in galvan / siege / umbral, a
  set-piece light table mismatch that predates E1); 126 M3 shots; M2 re-shot; `.design/audits/M3-render-audit.md`.
- Left open (in the audit): content spawn / entry street (M3-all-2), per-biome tuft surface (M3-all-3), the gym-dusk
  fallback rule (M3-all-5), set-piece housings (M3-all-6), noon highlights (M3-all-10), a second, independent audit.

---

# Part 9 — creature texture residency, render's half (2026-10-06)

Resolves Part 8 open item 1 (GPU memory). The client now binds only the side a view shows and releases what nothing
shows (client IMPLEMENTATION-NOTES "Creature textures"); render gives it three small things and fixes the metric it is
judged by.

## Layout

| File | What |
|---|---|
| `sprites/atlas.ts` | `infoOvercountBytes(textures)`: the level 0 of each map (RGBA8 albedo + RGBA8 normal + R8 emissive) |
| `sprites/billboard.ts` | `BillboardPool.atlasUsers(id)` / `atlasRefs(id)` (billboards sampling / binds outstanding), `infoOvercountBytes()` (Σ over the loaded sets, kept in `load` and the cache's dispose callback); `CreatureBillboard.setFlipbook(on)` + `flipbookEnabled`; `resolve(frame, flipbook = true)` |
| `renderer.ts` | `FrameHook.textureOvercountBytes?()`; the host's `textureCorrection()` = `materials.residentTextureBytes()` − Σ hooks' overcount, used by `copyInfo` (RenderStats.textureBytes), `counts()` and the baseline |
| `stage/wiring.ts` | the part-3 hook reports `sprites.infoOvercountBytes()` |
| `test/residency.test.ts` | 3 tests (below) |

## Design

**R1 — the §50.2.2 texture metric counted a sprite atlas 1.75 ×.** three 0.186 `Info._getTextureMemorySize`
(`src/renderers/common/Info.js` lines 449–509) adds `width × height × bpp` of the image AND the size of every
`mipmaps` entry; render's atlases put level 0 into `mipmaps` too (Part 3: `[l0, l1, l2, l3]`, or three uploads level 1
as level 0), so each map's level 0 is counted twice: a 2048² static atlas reads 58.7 MB for 33.5 MB of GPU memory, a
3072 × 2048 flipbook side 88 MB for 50.2 MB — Part 8's "three counts more (≈ 89 MB a side)". The GPU texture is
created with `mipLevelCount = mipmaps.length` at the image's size, i.e. exactly the chain `atlasSetBytes` /
`animAtlasSetBytes` estimate. The host now subtracts the surplus like it adds the KTX2 bytes three counts as 1:
`textureBytes = info.texturesSize + residentTextureBytes() − Σ infoOvercountBytes()`, so a creature atlas reads its GPU
bytes (`BillboardPool.stats().bytes`) and the client's residency budget and the metric speak the same unit. Only the
sprite atlases / singles use the `mipmaps[0] = level 0` pattern (characters' GLB textures generate their mips; zone
materials are KTX2). The correction is one signed term, allocation-free, evaluated per frame. Every number in this part
gives both readings (`raw` = before the correction). **This changes how §50.2.2 is measured — proposed entry E1 below;
it needs approval, and is a one-line revert (`textureCorrection` → `residentTextureBytes()`).**

**R2 — `CreatureBillboard.setFlipbook(on)`.** A released atlas stays on the GPU while a billboard samples it (§10.4.2:
disposed at refs = users = 0), so the client cannot free a flipbook a standing card plays. `setFlipbook(false)`
re-resolves the side with the flipbook ignored: the card shows the static frame (the same one the bind-in-flight path
shows), un-uses the anim atlas and no longer waits for it; `true` re-resolves (plays at once when bound, else the usual
still → flipbook re-point on the bind). One re-resolve per call; no program, material or draw call is added. The client
turns it off for a legendary static beyond 52 m of the player (never on screen: the diorama camera's ground footprint
ends ≈ 24 m out at the widest zoom stop).

**R3 — `atlasUsers` / `atlasRefs`.** Read-only views of the cache's two refcounts, so the client's budget guard never
counts an atlas a billboard still samples as releasable (render would keep it anyway).

## Measured

The client's before / after runs (`pnpm --filter @ewa/client harness:textures`, client IMPLEMENTATION-NOTES "Creature
textures", 1440 × 900, Intel UHD) read every step both ways. The correction is exactly 0.753 × the bound creature
bytes: Mirevale idle 495.2 raw → 444.9 MB corrected (2 atlases, 66.8 MB of GPU memory); a zenryu vs raikitsune battle
with the residency 789.2 → 613.1 MB; galvan_route beside a static 966.0 → 701.7 MB. With the residency and the
correction every step of the four scenarios stays ≤ 707.1 MB (cap 734.0) and returns to 444.9 MB after leaving.
`setFlipbook` in play: galvan_route's statics show their still frame beyond 52 m and play beside the player (one
flipbook bound at a time). Programs / draw calls: unchanged by construction (no material, program or draw added).

## Tests

`test/residency.test.ts` (3): three's own `Info._getTextureMemorySize` on a static and an anim set equals the four-level
chain estimate + `infoOvercountBytes` (1.753 ×), so count − overcount = `bytes`; the pool's overcount follows its
loaded sets (bind, release, release-in-flight, dispose → 0) and `atlasRefs`; `setFlipbook(false)` shows the static
frame, stops sampling the flipbook (`atlasUsers` 0 → the release frees it) and ignores a bind landing meanwhile,
`setFlipbook(true)` plays at once when bound or re-points once when the bind lands. Client end-to-end on the pool:
`packages/client/test/creatureTextures.test.ts`. Render total: 29 files, 264 tests.

## Open

1. The metric change (R1) needs approval: entry E1.
2. The sandbox (`?demo=legends`) still binds all 20 sides at once — a stress view (Part 8 open item 3), not play.

## SPEC CHANGELOG entries (§50.7 form; applied by the integrating session, 2026-10-06)

```
## 2026-10-06 — `50-verification-budget.md` §50.2.2 (Texture memory row), `10-render.md` §10.10 — the texture metric subtracts the level 0 three's `Info` counts twice for the creature atlases
Why: three 0.186 `Info._getTextureMemorySize` adds the image's level 0 AND every `mipmaps` entry; §10.4.1 puts level 0 into `mipmaps` (`[l0, l1, l2, l3]`, or three uploads level 1 as level 0), so every creature atlas, flipbook and single read 1.753 × the GPU memory it allocates (a 2048² atlas 58.7 MB for 33.5 MB, a 3072 × 2048 flipbook side 88.0 MB for 50.2 MB). The row measures GPU texture memory; it already corrects the KTX2 bytes three counts as 1. Source column becomes: `renderer.info.memory.texturesSize` + `materials.residentTextureBytes()` − the sprite pool's `infoOvercountBytes()` (= `RenderStats.textureBytes`).
Evidence: render IMPLEMENTATION-NOTES Part 9 R1 (three `src/renderers/common/Info.js` lines 449–509; the GPU texture has `mipLevelCount = mipmaps.length` at the image's size); `packages/render/test/residency.test.ts` (three's own count − `infoOvercountBytes` = the chain estimate, static and anim); the harness runs (client IMPLEMENTATION-NOTES "Creature textures": every row read both ways).
Affects: `packages/render/src/{renderer,stage/wiring,sprites/atlas,sprites/billboard}.ts`; `RenderStats.textureBytes`, `BudgetCounts.texturesSize` and `harness:budget` reports read 0.753 × the bound creature bytes lower (Mirevale idle 495.2 → 444.9 MB at 1440 × 900); `tools/asset-audit` reads the dump's `counts.texturesSize` unchanged in shape.

## 2026-10-06 — `10-render.md` §10.4.2 — `BillboardPool.atlasUsers(id)` / `atlasRefs(id)` / `infoOvercountBytes()`, `CreatureBillboard.setFlipbook(on)`, `FrameHook.textureOvercountBytes?()`
Why: the client's residency (20-client.md §20.4.4, entry below) must not count an atlas a billboard still samples as freed (render keeps it while users > 0), and must be able to free the flipbook of a card that stays up but is never on screen (a legendary static more than 52 m from the player): `setFlipbook(false)` shows the card's static frame and stops sampling — and waiting for — its flipbook.
Evidence: render IMPLEMENTATION-NOTES Part 9 R2–R3; `test/residency.test.ts`; client `test/creatureTextures.test.ts` (end to end on `BillboardPool`).
Affects: `packages/render/src/sprites/billboard.ts`, `renderer.ts`, `stage/wiring.ts`; no program, material, draw-call or allocation-per-frame change.
```

# Handover: fixed light layout (2026-10-06)

The zone handover took 6–9 s on the dev iGPU (Intel Gen-12) to the first destination frame, against the SPEC's 250 ms
(preloaded) / 1 500 ms (not preloaded). This phase fixes it in two steps: (a) a fixed light layout, then (b) preparing
the destination off the scene before the crossing, which (a) makes possible.

## Cause

- three 0.186's `LightsNode.customCacheKey` hashes every scene light's `id` and `castShadow` into the cache key of
  every lit render object, and `setupLightsNode` emits one light node per light into each lit program.
- Each zone created its own `SpotLight` / `PointLight` objects. So on a zone's first frame every lit render object was
  a new node build, and a zone with a different light count or kind mix added program variants.
- Measured before (harness, mirevale → mire_route): first destination frame 6.4–8.9 s, programs 109 → 119–125 at the
  first frame → 113 settled.

## (a) The fixed light layout

**`lighting/layout.ts`** is set as the renderer's `lighting` at §10.1.2 step 4 (`createLightingLayout()` in `rig.ts`).
- `LayoutLightsNode` (a `LightsNode`):
  - Every non-shadow `PointLight` / `SpotLight` without `map` / `colorNode` goes to ONE `LocalLightsNode`.
  - Everything else keeps a stock light node per light: the sun with its CSM, the hemisphere, shadow casters.
  - `customCacheKey` hashes only the own-path lights, so a zone's lamps, windows, braziers and crystals never change a
    key or a program.
- `LocalLightsNode` stores 4 `vec4` per light in one `uniformArray` (capacity 32), updated per render call in view
  space, and loops over them by a uniform count:
  - row 0: view position + cutoff distance;
  - row 1: view axis (target → light) + decay;
  - row 2: colour × intensity + cos outer;
  - row 3: cos inner.

  The math is three's `SpotLightNode` / `PointLightNode`: `getDistanceAttenuation`, then
  `smoothstep(cosOuter, cosInner, dot(L, axis))`. A point light uses cone cosines −2 / −1, which makes the cone factor
  exactly 1.
- **Why not three's `DynamicLighting` addon** (the first attempt): it keeps 3–4 `uniformArray`s per light type, each a
  uniform buffer. The lit fragment stages reached 13 uniform buffers, over WebGPU's 12, and every lit pipeline failed
  validation ("The number of uniform buffers (13) in the Fragment stage exceeds the maximum per-stage limit (12)"). A
  first harness "after" run with it measured nothing real.

**The shadow slots** (`rig.ts`): shadow-casting lights stay one node each, keyed by id. They are therefore a fixed pool
in the scene from construction, in `LightRig.layout`: the sun, the hemisphere, the arena's 2 beacons (already
persistent), and `LIGHT_LAYOUT.shadowSpotSlots = 2` spot slots.
- A zone's shadow-map caster (`castsShadowMap`: spot kinds with `castShadow`) borrows a free slot, positioned in world
  space.
- `releasePunctuals` puts the slot back to idle: intensity 0, `shadow.autoUpdate = false` (never rendered), a 1×1 map
  (`shadow.map.setSize(1, 1)`).
- Non-shadow lights are still created and disposed per zone under the zone root (free under the layout).
- Why 2 and not 6 (8 − 2 beacons):
  - every slot is a shadow map that every lit fragment samples, lit or not;
  - with 6 slots, 4 cascades + 2 beacons + 6 slots took the billboard material to 17 sampled textures (> 16; second
    validation error of the first attempt);
  - content's maximum is 1 per zone. The survey of all 21 zones (intact): max 1 shadow-casting spot, 0 shadow-casting
    point lights, 20 non-shadow spots, 18 non-shadow points, 21 lights.
- `castsShadowMap` is now spot kinds only. A `castShadow` lava / fire point light counts against the budget but renders
  no map, as brazier / crystal / candle already did; no zone has one.
- The dev budget check throws at the 3rd shadow-map caster (no free slot). The 8 / 24 counts are unchanged.

**Stats / dump.**
- `countPunctualLights` skips idle slots (`userData.ewaIdle`).
- `dumpZone` takes `extraLights`; the renderer passes `LightRig.slotLightsInUse()` while a zone is loaded. The housing
  checks and `lightIds` therefore see the zone's shadow caster as before.

**Measured after (a) alone** (harness, same machine load):
- first destination frame: preloaded 5.9 s, cold 5.0 s;
- programs: 109 → 109 → 109.

The light set was not the main cost. Node-build instrumentation (sandbox, wrapping `NodeManager._createNodeBuilder`)
showed the remaining 76 builds / 5.4 s of the crossing:
- 49 scatter `InstancedMesh` builds = 4.3 s. three's `RenderObject.getMaterialCacheKey` adds `object.uuid` for every
  `InstancedMesh`, because its instance buffers live in the node graph, so each one is its own build whatever the
  lights.
- 11 plain meshes = 1.0 s.
- 16 shadow-pass builds = 36 ms.

## (b) Preparing the destination off the scene

This is valid only because of (a): a compile made while zone A is up now has the same light key as zone B's frames.
- **`Renderer.prepareZone(next, { focus })`**:
  - `ZoneSystem.prepare` builds `next` with `scene: null` and deferred lights. The builder's `createPunctuals` returns
    the array it keeps, filled at adoption. A light of `next` would light the current zone: every zone is laid out
    around the origin.
  - The hero tier is gated until adoption.
  - `next`'s surfaces stay resident through the current zone's dispose (`preparedKeep`).
  - The renderer gates every unit and compiles them in the background, nearest the arrival first (the same
    `compileQueue`).
- **`loadZone`** of the same zone (id, seed, harvest level) adopts it (`adoptPrepared`):
  - the root joins the scene, the lights are created and the palette applied;
  - phase 1 compiles only the first-view units the background run has not finished;
  - the run continues without background slots (`CompileRun.urgent`), skipping units already ungated.
- **Dropping**: a prepare of another zone, a `loadZone` of another zone, `dropPrepared()` or `dispose()` drops it.
  Dropping while a zone is current keeps that zone's surfaces in the eviction.
- **Client**:
  - `SceneDirector.prepareZone(id, harvest, focus)`;
  - World3D `prepareNearEdge`: within `PREPARE_EDGE_M` = 48 m of a link's edge point, checked every 30 fixed steps
    outside battles, it prepares that zone at the arrival 8 m inside its opposite edge;
  - the harness's preloaded handover prepares and records the prepare's frame gaps (`HandoverResult.prepare`).

## Measured

Intel Gen-12 iGPU, headless Chrome; other sessions' harness Chromes were running throughout. Before and after use two
harness bundles built from the same tree, without and with this change (`EWA_HARNESS_BUILD_DIR` +
`EWA_HARNESS_NO_BUILD`, two runs each; the third "after" value is the spec's own build path, run last).

| | before | after |
|---|---|---|
| handover preloaded: first destination frame (SPEC ≤ 250 ms) | 6 402 / 8 895 ms | **105 / 68 / 196 ms** (`loadZone` 36 / 17 / 45 ms) |
| handover not preloaded (SPEC ≤ 1 500 ms) | 7 734 / 8 562 ms | **3 781 / 3 742 / 4 659 ms** |
| programs: before the crossing → first destination frame → settled | 109 → 119 / 125 → 113 | **109 → 109 → 109** |
| the prepare (preloaded only, in the background before the crossing) | — | 3.9 / 2.9 / 7.6 s; longest frame 1 083 / 833 / 1 716 ms (the synchronous `buildZone`, 0.9 s in the sandbox), other frames at the idle rate |
| `first-frame.spec.ts` mark (SPEC ≤ 2 500 ms on the reference GPU) | 64.0 / 34.4 s | **24.9 / 25.9 s** |

Notes on the table:
- Frames over 33 ms remain the norm on this iGPU under that load: its idle frame is 70–130 ms with the full post chain.
  The "no frame > 33 ms" check is therefore meaningful only on the reference GPU.
- The not-preloaded crossing is still over 1 500 ms. It still builds the destination (0.9 s) and node-builds every
  scatter `InstancedMesh` and the new plain meshes (≈ 2.5 s here).

**Sandbox** (`?zone=mirevale&track=1`, layout on):
- programs 89 after step 8, 107 with Mirevale;
- a prepared mire_route adopted in 2 ms (phase 1: 0 units), programs 107;
- a cold cinderhold after it: phase 1 4.1 s, programs 99;
- render targets 35 after step 8 (the 2 idle slots) and 36 with Mirevale.

**Leaks:**
- `leakCycle(3)`: geometries, programs, render targets, attributes and attribute bytes are ±0 after every unload.
  Textures +1 from the second round on: the known water-normal re-init (HANDOFF open issue, not new).
- Prepare → drop with Mirevale loaded: geometries 506 → 740 → 506, attributes 1 840 → 3 007 → 1 840, programs 107
  throughout. The drop's eviction releases Mirevale's retired field sets (−33 compressed textures, H5c), as any
  eviction does.

**Visuals:** harness `stage()` shots (spawn-noon, gym-dusk, lamps-night) on mirevale and cinderhold, before vs after
bundle:
- mean |Δ| 0.2–0.7 / 255;
- two runs of the before bundle differ by 0.8–5.5 / 255 (TRAA and day-cycle timing);
- the lamp pools match (lamps-night).

The warm re-key after an unload (Phase E3) now compiles nothing new, since no zone changes the light set. It is kept
as a guard.

## Tests

- `test/light-layout.test.ts` (4):
  - the layout key equals the boot key with the lights of 6 zones, while the stock `LightsNode` key differs for each;
  - slots and idle counting;
  - the loop's rows (view-space position, cone cosines, point light cone factor 1) and its key;
  - `ZoneSystem.prepare` / `adopt` / `drop`: off the scene, lights deferred, the current zone's sets kept on drop, the
    prepared sets kept through the current zone's dispose.
- `lighting.test.ts`: `castsShadowMap` spot-only; a borrowed slot goes idle and is never disposed; the 3rd shadow-map
  caster throws.
- `zone-dispose.test.ts`: lights under the root + borrowed slots = `spec.lights`; the slot idles on dispose.
- `zone-dump.test.ts`: the dump gets `extraLights`.
- Client: no new vitest. `handover-hitch.spec.ts` records `programsBefore` / `programsSettled` / `prepare`, and
  `EWA_HARNESS_NO_BUILD=1` serves a pre-built bundle (A/B).

## Open

- **The not-preloaded crossing (3.7 s)** builds the zone synchronously and node-builds every scatter `InstancedMesh`
  (uuid-keyed). The fix: scatter instancing whose instance buffers are geometry attributes, read by name, so all
  scatter meshes of a material share one node build. That touches the material graph, the shadow pass and the TRAA
  velocity path.
- **The prepare's one long frame** (0.8–1.1 s) is `buildZone`. Splitting the build into yielding steps would remove it.
- The two items above are closed by "Handover II" below.
- **Slots**: a zone with more than 2 shadow-map casters needs `LIGHT_LAYOUT.shadowSpotSlots` raised, within the
  16-sampled-texture budget (≤ 5 with the current billboard material).

# Handover II: shared scatter builds, a time-sliced build (2026-10-06)

Closes the two open items of "Handover: fixed light layout" (the not-preloaded crossing, the prepare's long frame).

## PROGRESS (resume point after a restart)

- [x] baseline numbers (harness bundle of HEAD ffe5d48 in the session scratchpad `hitch2/base`): preloaded first frame
      79 ms, prepare 2.75 s with one 717 ms frame; cold crossing 2 510 ms (lighter machine load than the last phase).
- [x] (a) `zone/instancing.ts` ScatterMesh + the build keep (`Renderer.installBuildKeep`): cold 1 089 ms, prepare
      963 ms; A/B shots mean |Δ| 0.04–0.97 / 255, programs / draws / triangles identical, attributes −288.
- [x] (b) `steps.ts` + generator builders (`buildZoneSteps`, terrain / skirt / house / pocket / jittered points); the
      digests of all 21 zones equal HEAD's, sync and sliced (temp test). Longest step ≈ 15–30 ms (node).
- [x] (b) `ZoneSystem.prepare` builds sliced: one 8 ms slice per frame right after it (`nextFrame`), cancel on drop,
      urgent on adoption. Prepare max frame 66.8 ms (= idle), 0 frames > 100 ms; prepare 3.1–3.7 s (was one 1.1 s frame).
- [x] the pipeline hold (`Renderer.installPipelineHold`): a disposed zone's pipeline releases wait for the next zone's
      phase 1. Cold crossing 692–1 348 ms depending on machine load (base 2 510–2 995 ms in the same sessions).
- [x] tests, budgets, leaks, A/B shots, SPEC + CHANGELOG (done; the sections below are final)
- [x] the build keep skips shadow-pass builds (they re-initialised disposed hero textures: +5 textures per Mirevale
      reload in `leakCycle(3)`); leak cycles ±0 again; `test/handover-ii.test.ts` (7); A/B fresh + round-trip shots.

## Layout

| File | What |
|---|---|
| `src/zone/instancing.ts` (new) | `ScatterMesh`, `ScatterMatrices`, `scatterColors`, `installScatterInstancing` (the `setupPosition` prepend) |
| `src/steps.ts` (new) | `Steps<T>`, `drain`, `runSliced` (budget, `cancelled`, `urgent`, `SliceStats`), `nextSlice`, `nextFrame`, `STEPS_CANCELLED` |
| `src/zone/scatter.ts` | `ScatterField` builds `ScatterMesh`es (shared tier matrix / tint buffers, `instances` instead of `count`); `jitteredPointSteps` |
| `src/zone/builder.ts` | `buildZoneSteps` (generator; `buildZone` drains it; each build has its own shape cache), `loadZone` `sliceMs` / `sliceWait` / `cancelled` / `urgent` / `sliceStats`, `isZoneMesh` |
| `src/terrain/mesh.ts`, `zone/generators/{buildings,interiors}.ts`, `zone/geo.ts` | `terrainChunkSteps`, `skirtSteps`, `houseSteps`, `interiorSteps` (the old functions drain them); `swapShapeCache` |
| `src/zone/system.ts` | `prepare(spec, { sliced, cancelled, urgent, stats })`, `PREPARE_SLICE_MS`; a prepare's keep is cleared only if still its own |
| `src/renderer.ts` | `installBuildKeep` (`buildKeep.states`), `installPipelineHold` (`pipelineHold.held`), `prepareStats`; `prepareZone` passes cancel / urgent / stats |
| `src/stats.ts`, `src/compilePlan.ts` | a `ScatterMesh` counts as an instanced draw (dump `instancedMesh`, `instanced` = its instances; compile-plan bounds / unit key) |
| client `src/harness/HarnessWorld.ts` | `HandoverResult.prepare.build` (the sliced build's slices, work ms, longest slice / step) |

## Design

**(a) Scatter builds shared.** three 0.186 keys an `InstancedMesh`'s node build by its uuid
(`RenderObject.getMaterialCacheKey`: `isInstancedMesh || count > 1`), because its instance buffers are node attributes
bound to that one object (`BufferAttributeNode.attribute`, resolved before the geometry in `RenderObject.getAttributes`).
- `ScatterMesh` is a plain `Mesh` (`count` stays 1) over an `InstancedBufferGeometry` that references the part geometry's
  attributes, index, groups and draw range (nothing copied) and adds the instance data as plain geometry attributes:
  `ewaInstM0..3` (vec4 rows of one `InstancedInterleavedBuffer` per tier, shared by the tier's class meshes) and
  `ewaInstColor` (tinted parts). Draw count = `geometry.instanceCount` (`RenderObject.getDrawParameters` reads it first).
  Attributes read by name resolve against each object's own geometry, so the key is material + attribute layout.
- The transform is three's `Instance.js` moved in front of `NodeMaterial.prototype.setupPosition` (installed once), for
  geometries that carry `ewaInstM0` only, so no other key or program moves. It runs for the beauty pass and for the
  shadow pass's override material (which uses the base `setupPosition`): position, `transformNormal`, `vInstanceColor`
  (three's `setupDiffuseColor` multiplies it in when `object.instanceColor` is set), and `positionPrevious` through the
  same matrix for the velocity MRT (three's previous-matrix copy differed only on a tier rewrite frame). Wind
  (`positionNode`) still runs after it on the instanced position.
- `ScatterField` keeps its buffers, chunk slices, masks and capacities; `count` → `instances`. `ScatterMesh.dispose()`
  fires the object's `dispose` (render objects) and disposes the wrapper geometry.
- Within a zone this alone turns 49 scatter builds into one per material × layout. Across a cold crossing it is not
  enough: the old zone is disposed first, and three drops a node build (and a pipeline, and programs) with its last
  render object. Hence:
- **Build keep** (`installBuildKeep`, wraps `NodeManager.delete`): the first time a zone mesh's (`isZoneMesh`, a WeakSet
  the builder fills) scene-pass build would be dropped, it gets one extra use, so it stays in `nodeBuilderCache` for the
  session. A build is shader text + binding layout, no GPU object; bounded by surface × layout × context (31–38 kept
  after Mirevale + mire_route). Shadow-pass builds are NOT kept: with them `leakCycle(3)` showed +5 / +10 textures
  (1024² hero textures "RE-INIT after destroy by … / ShadowMaterial", the `?track=1` tracker), and they are cheap.
- **Pipeline hold** (`installPipelineHold`, wraps `Pipelines.delete`): while a zone is disposed its render objects'
  pipeline releases are queued; they run when the next `loadZone` ends (both paths resolve after phase 1), in the next
  task when no load follows (before the warm re-key), or on renderer dispose. Pipeline keys are structural
  (`WebGPUBackend.getRenderCacheKey`), so the new zone's first view hits them instead of waiting on GPU pipeline
  compiles (≈ 0.4 s idle in the cold profile). Programs return exactly as before once released.

**(b) The time-sliced build.** `buildZoneSteps` is the old `buildZone` body as a generator yielding a label after each
unit (terrain field rows / chunk, skirt segment, water body, house wall / roof / dressing, LOD tier, prop, housing,
boundary piece, pond stones / planks / posts, plaza curb / pattern, warp room, pocket wall / prop / gate / switch /
merge / canopy row / level, static chunk, scatter section / 4 096 jittered candidates / field, digest batch).
- `buildZone` = `drain(buildZoneSteps(...))`; `loadZone(..., { sliceMs })` = `runSliced`. Same code, same order.
- Every build runs each of its steps with its own chamfer-box cache (`swapShapeCache`): the module cache matches sizes to
  1 mm, so what is in it decides exact vertices; interleaved builds (a dropped prepare still in flight, two prepares)
  would otherwise change each other's digest.
- `ZoneSystem.prepare`: one slice of `PREPARE_SLICE_MS` = 8 ms per frame, started by `nextFrame()` (a task right after
  the next animation-frame callback; 250 ms stall fallback for hidden tabs). A first version yielded with
  `scheduler.postTask` between 8 ms slices: frames waited behind the current slice (prepare max frame 100–183 ms).
  Right after a frame, the main thread of a GPU-bound iGPU frame is idle, so even the longest steps (15–30 ms in node,
  40–55 ms in the browser: a set-piece's geometry, a pond bank, a gym wall) land in that gap.
- `cancelled()` (renderer: the run was dropped / the renderer disposed) stops between slices (`g.return()`,
  `STEPS_CANCELLED`, handled quietly); `urgent()` (set when `loadZone` adopts a prepare still building) runs the rest
  without waits. A prepare's surface keep is cleared only if it is still its own (`clearKeep`).
- The cold `loadZone` still builds synchronously (fastest to the first frame; the overlay covers it).

## Measured (Intel Gen-12 iGPU, headless Chrome 154; other sessions' Chromes running; HEAD = harness bundle of ffe5d48)

`handover-hitch.spec.ts`, HEAD and final bundles back to back (`EWA_HARNESS_NO_BUILD` + `EWA_HARNESS_BUILD_DIR`):

| | HEAD | final |
|---|---|---|
| not preloaded, first destination frame (SPEC ≤ 1 500) | 2 062 / 2 510 / 2 995 ms | **687 / 743 ms** (1 327 / 1 348 under heavier load, before the shadow-keep fix) |
| preloaded, first destination frame (SPEC ≤ 250) | 63 / 79 / 89 ms | 42 / 46 ms |
| the prepare: total / longest frame / frames > 100 ms | 2.8–3.7 s / 683–1 150 ms / 1–2 | 3.8–4.1 s / **67 ms** (= idle) / 0 |
| the prepare's build | one call | 70–74 slices, 731–823 ms work, longest slice 41–58 ms |
| programs before → first frame → settled | 109 → 109 → 109 | 109 → 109 → 109 |
| node builds during the crossing (incl. the prepare) | 49 instanced + 11 mesh + 18 shadow | 0 + 1 + 5 (cold and preloaded) |

Cold profile before the pipeline hold (unminified bundle, CPU profile window = the director's `loadZone`): 150 ms of
neighbour plans in the client (`withNeighbours` → content `zonePlan`), 810 ms synchronous build (terrain 436 ms), then
phase 1 ≈ 600 ms, of which ≈ 400 ms main-thread idle (GPU pipelines). After: phase 1 41 ms.

- **Leaks** (sandbox `?zone=mirevale&track=1`): `leakCycle(3)` ±0 on geometries / textures / programs / render targets /
  attributes / attribute bytes every round (HEAD the same in the same session; the earlier "+1 texture" did not
  reproduce). Prepare mire_route → drop: geometries 508 → 744 → 508, attributes 1 560 → 2 495 → 1 560, programs 107.
- **Budgets** (`harness:budget --set M3`, final bundle): 0 cap violations on mirevale, cinderhold, deepcut_route,
  the_rift. Mirevale: draws 383, programs 109, geometries +2 (wrapper geometries), attributes 1 879 → 1 591.
- **Visuals** (harness `stage()` spawn-noon / gym-dusk / lamps-night, 1440 × 900): fresh mirevale + cinderhold mean |Δ|
  0.04–0.72 / 255. After a cold round trip (zone → link → zone, with the kept builds and held pipelines in use) 0.2–2.6 /
  255, from wind phase and the DOF-blurred crown in front of the camera; the HEAD bundle's own fresh vs round-trip shots
  differ by 3.8 / 255. Draws, triangles and programs equal in every shot.
- **Digests**: all 21 zones equal HEAD's, drained and sliced (a one-off test against a HEAD source snapshot).

## Tests

- `test/handover-ii.test.ts` (7):
  - scatter draws: no `isInstancedMesh`, `count` 1, the row attributes on the tier's shared buffer, the tint attribute,
    tier-0 instances, fewer layouts than draws, shared buffers per tier;
  - dispose fires each draw's `dispose` and its wrapper geometry's;
  - drained / sliced / interleaved builds give the same digest and info (mirevale, cinderhold, mire_route);
  - `runSliced` budget, stats, cancel (the generator's `finally` runs), urgent;
  - `loadZone({ sliceMs })` and `ZoneSystem.prepare` (sliced by default, cancelled, urgent, adopt).
- `zone-dispose.test.ts` (scatter draws wrap their geometry in an `InstancedBufferGeometry`), `zone-helpers.ts` (the
  mock GPU counts a `ScatterMesh` as instanced), `zone-dump.test.ts` (comment).
- `npx vitest run packages/render packages/client`: 79 files, 641 tests; `pnpm typecheck`; `npx eslint packages/render
  packages/client` clean.

## Open

- The cold crossing still pays the synchronous build (≈ 0.6–0.8 s, half of it terrain) and the client's neighbour plans
  (≈ 150 ms, content `zonePlan` for the destination's neighbours). Faster terrain chunk generation needs its own digest
  check.
- The prepare now takes 3–4 s on this iGPU (one 8 ms slice per ~50 ms frame) and starts 48 m from the edge; a bike
  (10.5 m/s) reaches the edge in ≈ 4.6 s. A crossing that arrives first finishes the build without waits (`urgent`).
- The kept node builds live for the session (bounded by surface × layout; 31–38 after two zones). Why kept shadow-pass
  builds re-initialised disposed hero textures was not pinned down (three's shared shadow override material swaps
  `colorNode` per object), so shadow builds are never kept.
- `ScatterMesh` relies on two three internals: the `getMaterialCacheKey` rule above and `NodeMaterial.setupPosition`. A
  three upgrade must re-check both (the A/B shots and `handover-ii.test.ts` catch a broken transform or layout).

# M3 review: framing, battle, harness (2026-10-06/07)

The render half of the independent M3 review's fix list (`.design/audits/M3-render-audit.md` "Independent review"):
R-all-1 (blocker), R-forgewall-2, R-all-6 / R-all-9 / R-saltmourn-3. SPEC: four CHANGELOG entries of 2026-10-06
(§50.6.1 headings, §50.6.2 per zone, §10.2.4 occluder fade, §10.7.5 trainers + pad).

## R-all-1 — the trainers stand beside their creatures

- `camera/battle.ts` `trainerSlot(cx, cz, fx, fz, side, out)`: `TRAINER_SLOT_M` 4.45 m from the ring centre (the old
  on-axis distance, content `ARENA_SLOT_M`), `TRAINER_SIDE_DEG` 45° off the battle axis toward the side away from the
  battle camera's +12° yaw — side 0 on the near half to the camera's left, side 1 the point reflection. On the axis the
  avatar stood in the camera → near-battler ray (rect overlap 0.17–0.56 in 17 of 21 M3 battle rows).
- `Stage.trainerSpot` and `fitCentre` (hall fit) use it; the client places the local avatar and the foe actor with
  SceneDirector `trainerPose` (render `trainerSlot`, facing the ring centre).
- Why 45°: `test/battle-trainer.test.ts` projects the harness's own rects (player: a 0.4 m × 1.6 m cylinder; battler:
  the card, feet → top ± half width along the camera right) through the rig's stock battle framing with the client's
  panel insets at 1440×900 and 1280×720, every heading, cards 0.8–2.69 m (sizeScale 0.5–1.5 × alpha 1.12; every
  manifest frame is square) and 1.6 × 1.25, singles and doubles, and every frame of the six cues. 30° fails a 2.69 m
  doubles card (6.3 %); 35–55° pass; 45° covers 0 % everywhere (margin for a taller creature).
- Harness `forgewall/battle--47.39_5.08` re-shot (scratchpad, see below): player rect x 126–292 against Bramblecub's
  601–827, the creature whole; `maskCoverage.battlers[0].full` is now the creature's own share (0.277; it read 0.6725
  with the avatar merged into it — M3-all-8's blind spot no longer bites in the stock framing).

## R-forgewall-2 — the ring levels a terrain pad

- `stage/terrainPad.ts` `TerrainPad`: like `PropCutaway`, edits the zone's terrain chunk meshes
  (`ewa:terrain:<cx>,<cz>`) in place — every vertex above the seat inside `padInnerM` 5.0 m (ring, curb, posts, pylons)
  is lowered to it, easing back (smoothstep, lowered only) by `padOuterM` 7.0 m; normals on the flat pad become up;
  saved originals are written back on undress (overlapping pads re-apply from the originals, so they compose). Only the
  touched vertex range is uploaded; nothing is added to the zone root, no material change (Pillar 7).
- The seat (`placeArena`): 24 samples on the ring rim and the curb's outer edge; with a pad the seat is the lowest the
  0.45 m skirt still closes downhill, `min(hi, lo + skirt − 0.05)`; without a zone (no pad) the Part 5 rule stays.
- `TerrainPad.adjust(x, z, y)` is the same cut analytically; wiring routes the actor pool's ground sampler through it,
  so the trainers and the spectators stand on the pad / bank, not in the air or in the hill.
- The forgewall anchor: centre −0.54 m, rim −0.81 … +0.24 m. Before: seat −0.14, the uphill ground 0.3 m above the
  ring top. Now: seat −0.41, every terrain vertex inside 5 m ≤ the seat (`test/terrain-pad.test.ts`, which also pins
  lowered-only, the ease, byte-exact restore and adjust = mesh).
- Known limit: trees are scatter, not terrain — a tree inside the 5–7 m bank on a steep slope keeps its original base
  height (a few cm to dm above the cut). None seen in the re-shot frames.

## R-all-6 / R-all-9 / R-saltmourn-3 — the occluder fade reaches the foreground

`materials/occlusion.ts` (the mask node only; nothing else in materials/ touched): `clearM` 1.0 → 0.35 m (a pine
crown reaching chest height in the kept last metre stippled the player: maskCoverage 0.40–0.43), and a second volume:
fragments > `fgNearM` 2.0 m in front of the focus (horizontal, toward the camera) and > `fgHeightM` 3.2 m above the
followed feet, each eased over 1.0 m, take the same dither (`max` of the two amounts). Ground dressing, fences, bushes
and lamp posts in front of the focus stay; nothing behind the focus changes. Same uniforms, no new runtime compile;
shadow maps keep the full occluder (scene-camera gate).

# M3 review: the four towns below the bar (2026-10-06 … 10-11)

The art half of the review's fix list, blocker 3 (Saltmourn, Skyrend, Cinderhold, Stormrook below the Phase E bar) and
blocker 4 (M3-all-3, green tufts on non-grass ground). Begun 2026-10-06/07 in a session that left it uncommitted; finished
and verified 2026-10-11 from the arrival views (rig 0, `harness:shots -- --set M3 --shots spawn-noon,gym-dusk,lamps-night`).
SPEC: CHANGELOG 2026-10-11 "M3 town art".

- **Tufts take the biome's colour** (M3-all-3 / M3-all-4). The per-biome `grassTints` multiply the card and could not
  desaturate it. `SurfaceParams.tone` (vec4) re-tones a card surface: `rgb = mix(rgb, luminance(rgb) · tone.xyz, tone.w)`,
  `tone.xyz` = the target divided by the surface's base luminance, so the texture keeps its light / dark structure.
  `Palette.grassTone` sets it on `tall_grass` with the palette (`MaterialLibrary.setTone`, also applied to a material
  created later). One uniform: no program change. The dressing `grassTints` became near-white so they no longer
  fight the tone.
- **High-albedo calibration** (M3-all-10 / R-all-5 / R-all-4): `SurfaceExtras.albedoCal` 0.82–0.88 on snow, salt sand,
  sky marble, cloud stone, bone chalk, pale plaza stone and sun marble, written into `albedoScale` once the baked set
  binds. The bake and its ≤ 0.85 ceiling are unchanged.
- **Cinderhold** (R-cinderhold-3). Ash: the soil's albedo is keyed to the height, and the first cut's strong drifts
  (ripple amp 0.3) painted zebra stripes, while the pebbles take the top of the normalised range so the bare ash
  otherwise lands on one dark value. New optional soil `drift` (organic albedo patches from their own noise, independent
  of the height; absent = no change to any other soil): pale ash `#7d766c` at 0.55 over dark cinder, low ripples
  (amp 0.1). Lava: `lava_glow` glows per texel (`emissiveFromAlbedo`) with a near-black crust (`#1c1513`), so only the
  molten flow glows; the pool is a flat extruded disc (planar UVs: the lathed dome pinched the texture into a starburst)
  meeting the rim's slope at 0.31 m; 15 large crust plates packed along the rim and 7 small rafts in the middle give the
  cooled skin and the hot centre; the kerb is fractured basalt and obsidian shards, not 16 glossy blocks. Braziers
  22 / 10 m → 30 / 11 m (the night was red-brown murk).
- **Stormrook** (M3-stormrook-1 raised, R-galvan-1). The ground was `storm_slate` under a `wet_flagstone` plaza: one
  material at one value. Ground `grave_moss` (a dark olive moor; `grove_moss` read as Mirevale's lawn), roads
  `wet_flagstone`, the fringe `storm_slate` (slate shows through by the roads and buildings), the plaza `tower_stone`.
  `storm_slate` lost its facet cells (it read as paving) and gained heath lichen. Crystal lamps 18 / 10 m →
  38 / 12 m, `#b4dcff` (one cold pool per lamp, the town read as empty at night). Galvan Route shares the palette.
- **Skyrend** (M3-skyrend-1/-2, R-skyrend-3). Plaza `cobble` (was `sky_marble`: white on white), paths `path_gravel`;
  stall timber `timber` and stall roofs `dragon_scale_tile` (the teal stripe read as knitted fabric, the prayer-flag
  awning as a rainbow plank; the flags stay on the shrine).
- **Saltmourn** (M3-saltmourn-1/-2). Plaza `harbour_plank` (a deck, was a grey cobble grid); the arrival view now holds
  the lighthouse and its door.
- **Plaza clutter** (all four; the thin plazas). `dressing.ts` `PLAZA_CLUTTER` / `plazaClutter` / `buildClutterItem`:
  6–10 clusters of 2–4 walk-through items 1.3–2.3 m inside the rim — salt rope coils, net piles with floats, fish
  baskets, lobster pots, kegs, small crates; storm cable spools; sky prayer cairns, pots, flower boxes; cinder coal
  heaps, firewood, kegs. The first cluster stands 30° off the south road, beside content's arrival point, so every
  arrival view holds one (a random start put Skyrend's 8 items all out of frame). Keep-clear: 0.9 m off hand-placed
  props and lights, 1.3 m off authored points, off roads, buildings and the set-piece. Merged into the static chunk
  meshes (shadow-casting), surfaces the biome already binds (`dressing.test.ts`: storm's prop timber is
  `harbour_plank`, so "binds" means the biome row plus its `PropStyle`). The grove (the bar) gets none.
- Budget (`harness:budget -- --set M3 --shots all --no-diff --budget-ms 0`, counts only, worst of the six shots): 0 count-cap
  violations. saltmourn draws 454 / beauty 150 / programs 109 / materials 18 / textures 566 MB; skyrend 364 / 139 / 113 / 20 /
  618 MB; cinderhold 314 / 114 / 109 / 18 / 498 MB; stormrook 328 / 118 / 115 / 18 / 508 MB. The clutter is merged into
  the chunk meshes, so the arrival frames' draws did not move (cinderhold 291, skyrend 309, stormrook 328).
- The bake: `bake --surface cinder_ash_soil --surface lava_glow` rewrote `materials.manifest.json` with only those two
  surfaces (the README says partial bakes merge); a full `bake` restored it (unchanged surfaces bake byte-identical).

## `form_rage` VFX (2026-10-08)

- The 49th `VfxId` (`VFX_FORM_IDS`): hollowmane's rage form — 180 crimson pixel shards bursting outward, 120 red
  streaks torn upward, a two-ring shockwave; `flash: 1`, `beaconPulse: 1`, chroma 0.016 / 160 ms, 1 100 ms. Played by the
  client's `formChange` timeline; the sprite swap itself is `Stage.setBattler` with the form's descriptor (same id,
  new frames → the billboard is replaced in place).

## Move motion styles: 14 `style_*` VFX (2026-10-08)

- `VfxId` gains `style_${MoveStyle}` (14: slash, bite, punch, tackle, beam, orb, wave, rain, erupt, spray, bolt, spin,
  shard, gust; `MOVE_STYLES`, `VFX_STYLE_IDS`; 63 ids). Recipes in `stage/vfx.ts` `styleRecipe` draw their phases in
  'type' (the spawn type's colour from the stage's table, colourblind palettes included) and 'type2' (`TYPE_ACCENT`, the
  type's light / dark accent). `spawn` / `spawnRecipe` / `BattleStage.vfx` take an optional `type`: a recipe with its
  own type (`type_*`) keeps it, one without (`style_*`) uses the passed type (default Normal).
- Three emission motions, CPU-side only (the shader integrates them like every other): `sweep` (a diagonal arc across
  the target in the plane facing the attacker, born in order — a slash), `jaw` (two rows above and below the target
  closing on it within their life — a bite), `trail` (spaced along from → to, born in order — a ground wave). The line's
  horizontal direction and its right hand are computed per phase (`_d`, `_r`; no allocation).
- Tuned once against the harness battle (WebGPU, CDP): bite, slash, rain, erupt, bolt, shard and gust were too faint
  at the battle camera's distance — bigger cards, lower spawn heights (rain 2.4 m, bolt 2.6 m), more intensity.

## Broadcast UI (2026-10-11)

`hud/layer.ts` restyled to the "Broadcast" direction (`.screenshots/ui-revamp/BROADCAST.md`). Public API, `HudModel`,
regions, dirty bits, clipping, bar placement (anchoring, reserved boxes, collisions, bottom inset), the HP tween and the
chat fade are unchanged; `tick` still allocates nothing.

- Palette mirrored from the client tokens (render may not import the client): black `#0d0d0f` / carbon `#18181c` slabs
  at 0.92 over the world, paper `#f5f3ee` text, fog `#a3a3ad` labels, `#2a2a31` bar tracks, ONE orange `#ff5b1f` only
  for the lead party card's ring, the prompt's key chip, the turn chip, the zone banner's edge block, the OBJECTIVE
  strip and the in-battle nameplate edge. HP: paper > 50 %, amber `#ffb020` > 20 %, red `#ff4b3e` below. No green left
  (the old `#5fd068` HP, `#b8e0a8` guild tag, `#9fd3ff` chat names, `#ffd97a` targets are gone).
- Type: names, numbers, labels and the zone name in the display face (the client's `setFonts` display string), weight
  800, uppercase (cached per string: no per-redraw allocation), italic for names / the zone / the turn chip; running
  text (chat lines) stays in the body face. Every font ≥ 14 px at uiScale 1 (the `hud.test` floor). Tabular numerals
  now advance by the widest digit (Barlow's digits are proportional) and stroke every outline before any fill, so a
  digit's outline no longer eats its neighbour.
- Shapes (canvas paths, no `transform`/`setTransform`: the `Ctx2D` subset is unchanged): slabs with a 12° right cut,
  mirrored (left cut) for the top-right column; HP bars are 12° parallelograms; badges, status and shake markers are
  flat rectangles / squares; no rounded rects remain.
- Regions: party = 48 × 68 cards (neutral `#4a4a54` band, paper band for a variant — the model has no types —
  initials, HP % as a number or KO, skewed bar, status square, orange ring on slot 0). Zone = a centred lower-third: a
  paper "NOW ENTERING" tag strip (`HUD.zoneTagH` 22) over an orange edge block + black slab with the 48 px name
  (shrunk to fit the region); the region is 78 px tall (was 72; still clear of the connection pill at +96). Top-right =
  a clock slab (paper sun / crescent, DAY / NIGHT, hh:mm) and the quest hint as an orange OBJECTIVE strip + the hint
  uppercase, ellipsised to the 440 px column (cached). Chat = one slab per line fading with it, fog name, paper text,
  clipped to the column. Prompt = orange key chip + slab with the verb and the target (italic). Nameplates = one slab
  (fog guild tag inline before the name, no longer above it; orange left edge when in battle). Battle plates (240 × 52
  as before) = slab with a type-colour left edge, italic name, LV, skewed HP bar, type badges · status · stages left,
  HP numbers right (own side); turn label = orange skewed chip; orb shakes = paper / dark squares. Connection = slab
  with an amber / red edge. Dev = carbon panel.
- `HUD.badgeH` 18 → 16 (flat badges sit inside the plate's bottom row). Badge ink: whichever of black / paper has the
  higher contrast on the type colour (black above L ≈ 0.18; was paper below L 0.45, which put paper on Fire at
  2.9 : 1); every §10.4.6 colour now gets ≥ 4.2 : 1. Colourblind tables still flow through `setTypeColors`.
- Tests: `hud.test.ts` expectations that matched drawn strings now expect the uppercase forms ('MIRE ROUTE', 'TABLET',
  'ROWAN', 'TURN 1'); nothing else changed.
- Spec text now out of date (lead to amend): §10.9 "2 px dark outline under every glyph over the world" (glyphs now sit
  on 0.92 slabs; the outline is kept but no longer the legibility device), "centre-top display face 48 px" (now a
  lower-third with a tag strip), the badge description (flat rectangles, contrast-chosen ink, 16 px); §20.6 comments
  ("48 px thumbs" are 48 × 68 cards; the prompt reads "E · TALK TO FENKEEPER" in caps).
- **Type icons on the battle plates** (2026-10-11, the user asked for icons instead of letter codes): a badge is a
  flat type-colour square with the type's icon (`hud/typeIcons.ts`, the client's `ui/typeIcons.ts` verbatim) stroked
  in the luminance-chosen ink; one cached `Path2D` per type (built on first use, nothing per frame). Surfaces without
  `Path2D` or `translate`/`scale` (the node test fakes) fall back to the 3-letter name.
- **Creature sprites in the party cards** (2026-10-11, the user: "i want to see my ewamon sprites here"): each card
  (now 56×76, was 48×68) draws the species' 128 px WebP front thumbnail — the same file the client's DOM uses,
  `/creatures/thumbs/<id>_front.webp` — pixel-crisp (`imageSmoothingEnabled = false`), contained in the card's top
  40 px, with the HP % and bar below. One fetch + `createImageBitmap` per species on first ask; the party region is
  re-marked dirty when it lands; initials until then or when the file is missing. Nothing loads without
  `createImageBitmap` (node tests). Bitmaps are closed on `dispose`.

## Battle-form auras (2026-10-11)

The user asked that a Majin / Tenjin form be recognisable by an aura that moves in the game, not one drawn into the
sprites (`.design/majin-tenjin.md` §8; SPEC §10.7.5 "Battle-form auras").

- `stage/aura.ts` `AuraSystem`, owned by `Stage` (`stage.aura`): 4 slots (every doubles position), each a flames
  `Sprite` (192 particles) and a sigil `Mesh` under the stage root, built at construction and hidden while idle. One
  shared `PointsNodeMaterial` and one shared `MeshBasicNodeMaterial`; the per-slot values (feet, the camera's right
  and back, card size and kind, level, a seed) are read through `userData(...)`, so an aura never builds a program.
  Both materials are in the step-8 warm-up (`wiring.ts` `warmupObjects`).
- The loop costs no CPU: each particle's age is `fract(clock / cycle + seed)` on the VFX clock (static seeds in one
  instanced attribute). Per frame the CPU writes the slot's anchor (the posed card's world position + lift, so a lunge
  carries the aura), its fade level and the billboard's rim colour.
- Rim: `CreatureBillboard.setRimColor(r, g, b)` writes the per-object `typeColor` (the rim term's colour) with an HDR
  value; `refreshTypeColor()` restores it when the aura ends or the billboard changes hands.
- Stage hooks: `setBattler` passes `desc.aura` (a new billboard under the same ref takes the slot and fades in; the same
  creature re-set keeps its level), `faint` and `syncFrom` with hp 0 end it, `undress` clears all, `dispose` disposes.
- Tuning measured in the sandbox over CDP (WebGPU): a crimson with any blue turned pink under bloom + ACES, so Majin
  runs orange-hot (1, 0.13, 0.01) → blood red (0.72, 0, 0) with no blue; Tenjin's first white streaks were warmed to
  gold and shortened (rise 0.62 → 0.42 of the height). A first fade bug (`target > level` stepped a full aura back
  down every frame) is covered by the "same creature re-set keeps its level" assertion.
- Like every VFX it never writes `mask.y = 1`, so a far battler's flames are softened by the DOF while the creature
  stays sharp. That's acceptable (the sigil and rim carry the read), and it's noted in case a review wants them sharp
  (a mask write would also sharpen the floor behind every flame texel).
- Sandbox: `?demo=battle&mine=thornback&foe=hollowmane_rage&mineAura=tenjin&foeAura=majin`, `__ewaSandbox.part3.aura(side, kind | null)`.
- `majin_gold` (zenryu's Super Saiyan Majin form, the user's choice of a gold aura): kind index 2 in the same shared
  materials (no new program). Majin motion and sigil; flames orange-gold → amber, rise 0.55, × 1.4 size, outward 0.04;
  sparks are electric-blue streaks; rim gold. The first pass (cream 1, 0.92, 0.5) read pale under bloom; saturated to
  (1, 0.8, 0.18) → (1, 0.5, 0). Sandbox: `&mine=zenryu&mineAura=majin_gold`.

## `form_tenjin` — the Tenjin Form's burst (2026-10-11)

- A 64th `VfxId` (`contracts.ts` union, `VFX_FORM_IDS = ['form_rage', 'form_tenjin']`, `VFX_TABLE`): the Tenjin
  Form's transformation burst, the opposite of `form_rage` (`.design/majin-tenjin.md` §8). A whole gold ring opening
  at the feet (2 ring cards, 1 → 3.2), a slower white-gold inner ring (delay 0.15), 140 gold star motes rising
  straight up (gravity −2.2, slow, drag 0.4), a white-gold star card at the chest, `flash` 0.45 (soft; rage is 1),
  `beaconPulse` 0.7, no chroma, 1 100 ms default. Same pooled emitters, no new program.
- `form_rage` stays the Majin burst (the client plays it for form ids `rage` and `majin`).
- `test/stage.test.ts`: 63 → 64 ids; the form block is `['shiny_sparkle', 'form_rage', 'form_tenjin']` before the 14
  styles. SPEC §10.7.5's VfxId union needs `'form_tenjin'` (the lead amends it).
- Not tuned live: the colours follow the Tenjin aura's (gold that survived bloom + ACES in the aura pass), but the
  burst was not looked at in the sandbox or a battle.

## Arena backdrop — the PvP stadium (2026-10-11)

PvP battles leave the overworld: the client unloads the zone and fights in a dedicated venue. `stage/arenaBackdrop.ts`
`createArenaBackdrop(): ArenaBackdrop` (`{ root, update(dtSeconds), dispose() }`) builds a stadium bowl round a ring
dressed at the world origin; the client adds `root` to the scene and registers it with `setZoneRoot(root)` so it gets
the normal sun / hemisphere / CSM / fog, then `stage.dress({ x: 0, z: 0 }, ARENA_BACKDROP.terrain, …)`.

- **Shape follows the battle camera.** The camera orbits the ring centre at −28° pitch (FOV 28°), 12–22 m out
  (+3 m on the `wide` cue, −2.5 m on a push), i.e. always on the cone h = r·tan 28°. The 18 tiers are laid on that
  slope (0.85 m deep, 0.452 m rise) behind a 1.1 m parapet at r 6.6 m, so the crowd's heads stay ~2 m under every camera
  position over them; the concourse / back wall (r 24) and the canopy underside (13.4 m) stay outside / above the
  farthest camera (r 22.1, h 11.7). Everything is rotationally symmetric, so any diorama heading and every cue orbit is
  clear. Inside r 6.6 the floor is flat and empty (ring, curb, posts, pylons 4.7 m, trainers 4.45 m, the stage's
  spectators 5.9 m stand on it).
- **What the battle camera actually sees**: with a 28° FOV at −28° the frame's top edge looks ~16° down, so at the
  usual 13 m framing the world visible behind the far battler ends ~9 m past the centre. That is why the parapet sits
  at 6.6 m (not further out): its LED ribbon + orange line run along the frame's top edge, with crowd at the top
  corners; the full bowl reads on wider shots, the pre-battle view and cut-aways. A client that wants more stadium in
  frame needs a different camera (e.g. a shallower pitch) — not changed here.
- **Look** (Broadcast): carbon surfaces (vertex colours), paper-white floor markings (a line round the curb, a tick
  crown, an outer line), grey aisle nosings, one hot orange (`#ff5b1f`) only on the parapet's light line, the ribbon's
  chevrons and the screens' centre mark; no green (crowd shirts are greys / paper / blues / deep reds / ochre). The
  floor is a polished dark slab with fwidth-antialiased seams (TSL, no texture). LED ribbons (parapet + back wall) scroll
  paper slabs; four back-wall screens show a slanted broadcast card with a sweep; a light ring under the canopy; four
  floodlight masts with lamp grids.
- **Crowd**: one `InstancedMesh` (1 854 seated figures, 44 tris each; legs / torso / head by a vertex attribute,
  shirt colour + phase and skin per instance as `InstancedBufferAttribute`s). Bob and a wave rolling round the bowl
  (~8.4 s a lap) run in `positionNode` on one time uniform; `update(dtSeconds)` only advances it (wraps hourly). Pass
  the scaled frame time so hitstop freezes it.
- **Budget**: 5 meshes / 5 materials / 5 beauty draws; the structure is the only shadow caster (sun cascades). Measured
  in the sandbox (WebGPU, Intel Gen-12): +5 beauty draws, +11 total; 106 k triangles (82 k of them the crowd); no textures, no punctual lights
  (the stage's two beacons + emissive strips under bloom light it). Works on the WebGL2 fallback (standard node
  materials, instanced attributes, no compute).
- **Exports**: `ARENA_BACKDROP` (dimensions, `terrain: 'forge'`, `timeOfDay: 21.5 / 24`), `ARENA_COLORS`,
  `ARENA_LIGHTING` (a neutral night-venue `LightingPalette`) and `ARENA_GRADE` (neutral `GradePalette`) for the host's
  `setLightingPalette` / `setGrade` while no zone is loaded (otherwise the last zone's sky / fog / grade stay),
  `ARENA_CAMERA_MAX_DISTANCE`, `crowdSeats`, `tierFront`, `tierY`.
- **Sandbox**: `?demo=arena` (no zone; the backdrop as the zone root, `ARENA_LIGHTING` + `ARENA_GRADE` unless
  `&palette=0`, 21:30 unless `&t=`); the `?demo=battle` controls (`&mine=`, `&foe=`, `&auto=0`, `&panel=0`) plus
  `&terrain=` and `&h=0..3`. `window.__ewaArena` is the backdrop.
- **Tests** (`test/arena-backdrop.test.ts`, node): builds without a GPU (5 meshes, one instanced crowd, node materials,
  < 200 k tris, one caster, no lights); nothing above the floor inside the parapet and the stage's dressing fits inside
  it; the camera → battler corridor (24 headings × every cue orbit × push-in … widest framing, singles + doubles, feet
  and 3 m tops) stays ≥ 0.3 m over the crowd at the top of the wave and under the canopy; the tiers follow the camera
  cone; `dispose` frees 5 geometries + 5 materials once, detaches the root, is idempotent.
- Not in the SPEC yet (the lead amends §10.7 if the arena stays).
- **`zoneRoot()` and a disposed zone** (2026-10-12): the disposed handle stays in the host's `zone` until the next
  `loadZone`, and `zoneRoot()` returned its (detached) group, so `setZoneRoot(backdrop)` never took effect (stats,
  probe, `dumpZone`, the opaque budget toggle missed the stadium). `currentZoneRoot(zone, external)` now skips a
  disposed handle (tested in `arena-backdrop.test.ts`). The white world after leaving the arena was not render's: see
  the client notes, "Arena PvP" (the zone load predicted its first view at the zone's spawn).

## Zone sculpts (2026-10-20)

- Draws content's sculpted zones (SPEC §10.5.5 amended): `bridgeSteps` (plank deck, fascias down past the waterline,
  posts, rails, segment by segment along the deck centreline; a crossing inside the set-piece extent is skipped, the
  set-piece draws it), `cragSteps` (a faceted `buildRock` sized to each cliffed round lift, seated on the lowest ground
  round its foot), `structureSteps` (curtain-wall blocks with merlons, palisade stakes, `tower()` on its mound; nothing
  where the crest was cut down by a road, so gates stay open) and a `cliff_rock` scatter kind (boulders on every slope
  over 1.1, walk-through: they stand on unwalkable samples).
- Scatter mirrors content's new solid rules exactly (`slopeAt` / `SCATTER_MAX_SLOPE`, `wetNear`, `roundBody`):
  `client/test/footprints.test.ts` passes unchanged. Non-solid scatter (bushes, flowers, tufts, stumps, cover, margin
  trees and rocks) also keeps off the water mask, so nothing grows in a river or the sea.
- `layoutOf` adds `corridor(x, z)` (distance to the sculpted road, replacing `|z - roadZ(x)|` in the tree acceptance),
  `bridges`, `crags`, `structures` and `field`; the splat paints a broken shore band from the water mask round rivers,
  lakes and seas (`SplatContext.wet`), circles only round ponds (a river's area-equivalent circle had painted a dirt disc).
- Cinder water is drawn `lava_glow` (the ash ravine's lava, Cinderhold's lava lake).
- New prop builders `buildTent`, `buildCampfire` (`PROP_BLOCKER` 1.3 / 0.7 = content's table).
- Sandbox: `&far=<m>` sets a survey camera distance beyond the zoom stops (shape checks only; fog and DOF still apply).
- The deprecated `planLayout` no longer equals content's plan (sculpts are content-only); the harness anchors use
  `layoutOf(spec)` now, and its equality test is gone.

## Honor shapes the world (2026-10-20)

- `Renderer.setShadow?(level)` (optional so the fakes keep compiling) → `DayCycle.setShadow`: the shadow multiplies
  the sun, the hemisphere fill, the environment and the fog density and tints the fog after the weather's tint
  (`shadowParams`, pure). Level 0 is the identity, so a clear zone renders exactly as before.

## Majin vs Tenjin seasons (2026-10-20)

- `Renderer.setSkyMood?` → `DayCycle.setSkyMood` → `SkyController.setMood` (turbidity offset and rayleigh scale on
  both sky meshes, after the harvest blend), a sun and hemisphere tint (the diorama camera looks down, so the sky
  alone barely shows: checked live, the light is what reads), and a fog tint scaled by daylight so a red or gold haze
  does not glow at night. null is the identity.

## World effects: footsteps, prints and grass that makes way (2026-10-21)

SPEC §10.7.8. `worldfx/` (`WorldFx`, built in `stage/wiring.ts` with the part-3 bundle and updated right after the actor
pool; `Part3.worldFx`).
- `ZoneHandleImpl` carries `spec` and `splat` (the builder's own `SplatContext`), so the ground a foot lands on is
  classified from exactly what the terrain was drawn from. `CharacterPool.forEachWalker` hands out the rigs' own
  vectors (slot, feet, ground normal, measured speed, yaw, camera distance²), allocation-free.
- TSL scoping, measured in the WGSL: a node shared between `select` branches is emitted inside the FIRST branch that
  uses it. The particles' age (for the leaf's spin) was built in the leaf branch and read uninitialised by every other
  shape, so the fade was 0 and every particle was discarded. The life fraction and the spin are `varying`s now
  (computed once per particle in the vertex stage).
- The particle colour node is premultiplied by hand (glow 1 = additive, coverage 0): `premultipliedAlpha` stays false,
  or three multiplies by alpha a second time and every puff turns into a dark smudge. The discard is on the coverage
  before the glow term (an alpha test would drop every additive texel).
- Lit particles take `light`: the day's key colour × (0.22 + 0.53 × daylight) plus a cool fill, about 3/4 of the
  sun-lit ground at noon (checked against the live sun / hemisphere intensities in the sandbox).
- The prints reuse the decal recipe (MultiplyBlending needs `premultipliedAlpha` on WebGPU, §10.4.7).
- Sandbox: `__ewaSandbox.renderer()` returns the renderer (shader dumps with `renderer.debug.getShaderAsync`).
- Grass: `SharedUniforms.push` (4 × vec4, `ewaPush0..3`) is an addition to the verbatim §10.2.3 interface, optional like
  `occlusion`. `WindParams.push` is a per-material uniform on every card (1 only for `tall_grass`), so the card
  program count is unchanged; scatter's attribute instancing runs before `positionNode`, so `pushDisplace` works on
  the instanced (zone-frame) position and the shadow pass bends the same way. The existing `GroundCoverReveal`
  (creature reveal discs through `ScatterMask`) is untouched: the push is a vertex bend, the mask a per-instance scale.

## World effects: ambient motes (2026-10-21)

- `worldfx/ambient.ts`: one `Sprite` of 720 motes, two layers selected per instance (`extra.z`), each layer's look in
  uniforms (colour pair, drift, density / size / alpha / glow, wander / blink, height band). Positions are pure
  functions of seed and clock in the vertex stage; alpha, glow and colour are `varying`s (the TSL first-branch rule
  of the footsteps entry). Density is a per-mote threshold (`extra.x < density`), so thinning hides motes instead of
  fading all of them.
- `FrameHook` gains `setWeather?`, `setShadow?`, `setSkyMood?`, `setAmbient?`; the host forwards its own setters to every
  hook, and `Renderer.setAmbient?` exists only to reach them (the client turns the air off in a pocket).
- Honor has no "lit" level (shadow 0..4 only), so a clear zone shows its biome air; the season's sky mood is the bright
  counterpart (red or gold motes over Solenne).

## World effects: cloud shadows and light shafts (2026-10-21)

- Cloud shadows multiply the albedo (`colorNode`), so they dim the sky fill as well as the sun: stylised, and with
  no extra light term it costs two noise lookups per fragment and no program. Billboards and the character material
  are not shaded (their own graphs); a creature in a cloud shadow keeps its light, which read fine in the sandbox.
- The shafts' block of cells is centred on the focus's cell, so the outer ribbons jump when the focus crosses a cell
  boundary; they sit beyond the 16 m fade, where they are already invisible.
- Checked live in the sandbox (Mire Route: a cloud edge over the road at noon; shafts at 18:30).

## World effects: weather on the ground, heat haze (2026-10-21)

- Frost first read as a snowfield (whole route white, grass too) and then as camouflage blobs (a coarse noise with a
  narrow edge); the shipped rime is a fine grain (4.5 / m) shaped by a soft coarse field, at most half white, on
  upward faces only. Checked live under hail on Mire Route; rain shows puddles and mud prints there.
- Heat haze samples `beautyT` at an offset uv instead of reading it in place; GTAO, TRAA and the rest take that as their
  input. The offset is multiplied by `1 − mask.y` so the sharp player never wobbles. Velocity and depth stay
  unshifted (the shimmer is ≈ 2 px, below anything TRAA reprojects visibly).

## World effects: water that lives (2026-10-21)

- Foam and caustics come from the water mesh's `depthBelow`, never from a depth-buffer read (§10.5.6 keeps the water
  graph free of one). The first pass read wrong live on Tide Route: a solid white strip along the shore (0.45 m band on
  a gentle beach is metres wide) and a caustic web over the whole shallow sea; the shipped values are a 0.28 m band
  that breaks into a lip and washing lines, and caustics at 0.16 gain over 1.8 m.
- `GroundSource.surfaceY` (the collider's water level) places the fish on the surface; `FishShadows` picks loop centres
  with its own seeded mulberry32 and tests the whole loop for open water.

## Hit weight: the hurt pose and the ghost of lost HP (2026-10-21)

- `POSES.hurt` gained a squash and a rebound and a firmer knockback (260 ms); `sprites.test.ts` follows the new keys.
- The HUD's ghost shares the HP tween's repaint clock, so it adds no faster cadence; `hud.test.ts`'s 30 Hz check now
  spans the tween and the drain. The ghost only draws above the target value: a heal tweens the fill up with no ghost
  ahead of it (caught by `hud-ghost.test.ts`).

## Creatures that sit in the light (2026-10-21)

- The sun rim reads `ctx.lighting.sun` (colour × intensity ÷ the SPEC light unit), not the day table, so the weather's
  sun multiplier, honor's shadow and the season's sky colour all reach it. At 0.9 the backlit white creatures bloomed
  into blobs (Mire Route at 17:30, the camera facing the sun); 0.45 with a thinner edge (power 3.4) keeps a warm halo.
- The rim is masked by the card's alpha cut, so it never lights a transparent texel; the foot shade multiplies the
  albedo only (not the glow), between `footV` and `footV + 0.16` of the card's uv.

## First-person view (2026-10-22, not in the SPEC)

- `CameraRig.setFirstPerson(view | null)` (contract addition): with a look (the diorama yaw convention — forward is
  (−sin yaw, −cos yaw) — and pitch, clamped ±80°) the `DioramaRig` puts the eye at the followed feet + 1.2 m, 0.4 m
  in front of the body's axis (the chibi rigs are 1.54 m tall, 0.70 m deep: just in front of the face), with a 70° /
  near 0.08 m lens; null restores the diorama lens. Only the diorama pose of a followed actor: a battle / inspector shot
  ignores it. The shake keeps its diorama angle (computed at the default zoom distance, not the 1.4 m eye distance).
  `BasicDioramaRig` ignores it. While the followed body emotes, any emote (`DioramaRigOptions.emoteHead` →
  `CharacterPool.emoteHead`; 2026-10-27, was the breakdance only), the eye rides the head joint: the eye's offset from
  the upright head joint and the look are turned by the head's rotation relative to its upright bind rest, from the
  posed joint, so the view nods with a dab, looks down at the bird's crank, spins and hangs upside down with the breakdance.
  Both ease in and out by the emote weight (last frame's body pose: the camera updates before the pool). A hidden body
  shows while it emotes (2026-10-27, player ask: see the hands move), its head joint shrunk to `FP_HEADLESS_SCALE` so
  the eye inside it looks out; the scale is set after the mixer and restored when the emote ends (the mixer skips an
  unchanged value, so it would not restore it).
- `ActorPool.setHidden(id, hidden)` (contract addition): hides one actor's body (its feet, decal and nameplate anchor
  stay); `spawn` resets it. The client hides the player's own body in first person.
- No see-through in first person (2026-10-25, player report: a dithered hole in the roofs straight ahead). The occluder
  fade's capsule and foreground volume are for the diorama camera: `DioramaRig.firstPersonActive` (true when the last
  `update` posed the eye) makes the renderer write strength 0 (`occlusionStrength(shotBlend, fp)`) in the same frame the
  eye moves, so neither toggle shows a frame of dither. A uniform only: same programs, no recompile.
  `InteriorsHandle.setView(null)` (contract widening) stands every wall of the active hall; the client passes null in
  first person (it passed the look yaw, which dropped the wall behind the eye and left it easing back up on a turn).

## Breakdance (emote 7, 2026-10-22, not in the spine)

- `EmoteId` is 0..7: emote 7 plays for `BREAKDANCE_MS` (6 s; `emoteMs(n)`, the other emotes keep 2 s) as a procedural
  pose (`EMOTE_POSES[7] = 'breakdance'`, `poseBreakdance`): toprock, windmill, headspin, air flares and a freeze
  (`BREAKDANCE` numbers). The rigs have no dance clips, so the root lifts, tilts (Euler order YXZ) and spins per phase
  and the limbs are aimed in root space after the mixer. The frame start now writes `root.rotation.set(0, yaw, 0)` so a
  tilt never outlives the dance. Like every emote it yields to walking. The HUD card shows 🔥.
- `ActorPool.setHop(id, ms)` (contract addition): the actor hops in place (`HOP`), for villagers dancing along.

## Emote wheel (emotes 8..14, 2026-10-27, not in the spine)

- `EmoteId` is 0..14; `emoteMs(n)` reads `EMOTE_WHEEL_MS` (protocol `emoteLengthMs`'s numbers). 8..14 are procedural
  poses like the breakdance (`EMOTE_POSES`, numbers in `SILLY`): high five (wind-up, slap, then flapping the hurt hand
  while hopping on one foot), "you, me, battle" (point at the camera, thumbs at the own chest, boxing bob with jabs),
  whip / nae nae (two whips, then the sway under a raised waving arm), dab (six snapping dabs, side to side, then one
  held and trembling), six seven (palms up, weighing ever faster with shrugs, then arms up for the SIX SEVEEEN), the
  bird (a music-box crank, the finger snaps up and holds, then the hands on the cheeks, peeking around naughtily) and crying (hands
  to the face, heaving shoulders, a wail every 1.3 s). Each sets the root (`rootPose`: lift, lean, yaw, roll), turns
  chest / head (`turnBone`) and aims both arm segments (`arm`, upper arm then forearm to the wrist) in root space after
  the mixer; zero allocation. HUD cards: ✋ ⚔ 🕺 😤 67 🖕 😭.

## Quality presets (2026-10-23, not in the SPEC)

- `quality.ts`: `GraphicsQuality` `'low' | 'medium' | 'high'` and `QUALITY_PROFILES`. `high` is the SPEC (pixel-ratio cap
  1.5, 4 × 2048² sun cascades, GTAO 16 spp, DOF, bloom). `medium`: cap 1.25, 4 × 1024², GTAO 8 spp. `low`: cap 1,
  4 × 1024², no GTAO, no DOF, no bloom (TRAA, the grade, grain and chroma stay; the user's toggles still apply on top).
  Since 2026-10-25 every preset has 2 sun cascades (1536² + 768² at `high`, 1024² + 512² below) and GTAO at 8 spp and
  quarter resolution: see "Cheaper shadows and reflections".
- `RendererOptions.quality` (default `'high'`, so tests and harnesses see the SPEC graph) and `Renderer.setQuality(q)`
  (contract additions). `'auto'` resolves through `recommendedQuality(caps)`: `low` on an integrated Intel adapter
  (`isIntegratedIntel`: WebGPU `intel <arch>` or an ANGLE string; Arc / `xe-hpg` excluded), `medium` on the WebGL2
  fallback, else `high`. `RenderCaps.adapter` is now the GL `RENDERER` string on WebGL2 (was always null).
- Live switching: the pixel-ratio cap goes through `clampPixelRatio(requested, cssWidth, cap)`; the sun cascades through
  `LightRig.setSunShadowMap` (the CSM cascade lights' `mapSize`; `ShadowNode.renderShadow` re-sizes from it every update,
  no recompile); the post graph through `PostStack.setQuality` → `planPostGraph(f, backend, passes, quality)` (a rebuild
  only when the plan changes).
- Measured in the sandbox (`&quality=`, `__ewaSandbox.setQuality`), mirevale at 1440 × 900 CSS, DPR 2, headless Chrome on
  an M2 Max, median whole-frame GPU ms: high 228, medium 163, low 41; texture memory 583 → 192 MB, render targets 36 → 14.
  Bloom alone was ~50 ms of low's ~95 before it was dropped (its mip chain is a dozen passes; quarter resolution barely
  helped), so `low` turns it off rather than shrinking it.

## `CameraRig.orbitBy` (2026-10-23, not in §10.7.2)

- Optional `orbitBy(rad)`: in the diorama, turns the yaw at once (no ease) for a canvas drag; the heading index follows
  the nearest 90° step so `headingIndex` users (rotate keys, interiors, halls) keep working. `setHeading` with the
  current index but an off-grid yaw now eases back onto the grid instead of returning early. The placeholder rig has
  no `orbitBy`.

## Battle camera sweep and drag (2026-12-13, SPEC §10.7.4)

- One more yaw offset (`battleOrbit`) sits on top of the battle pose in `composePose`, before the cue's orbit, so the
  band re-tilt, the cue bisection, the crown pull-in and the shake all see the turned camera. A push-in zeroes it,
  `inspect` zeroes it, and a release keeps it while the shot blends out (no jump on the way back to the diorama).
- `orbitBy(rad)` in a battle shot adds to it, clamped to ±`BATTLE_DRAG_MAX_DEG` (70°), and restarts the hold
  (`BATTLE_DRAG_HOLD_MS`, 4 s). Past the hold, with `setBattleSweep(true)`, it eases (exp, `BATTLE_SWEEP_EASE_MS`
  1.4 s) toward `BATTLE_SWEEP_CENTER_DEG + BATTLE_SWEEP_AMP_DEG · sin(2π t / BATTLE_SWEEP_PERIOD_MS)` (8° ± 8°, 18 s).
  The sweep is off by default so every older rig test keeps the stock pose; the client turns it on with
  `!effective.reduced`.
- Why 0°…16°: a probe of `battle-trainer.test.ts`'s cover measure over the offset found the side-0 trainer covering a
  2.69 m doubles battler's card 3.3 % at +16°, 5.4 % at +20°, 7.6 % at +24° and 12 % at +32°; the other way is clear
  of the trainer but crosses the battle axis at −12°, where the near battler eclipses the foe (11 % of a same-size card
  at 0°, 1 % at +16°). The cover measure is a screen-rect overlap that ignores depth, so part of what it counts is the
  trainer standing behind its creature; a depth-aware measure (or trainers a step further back) would allow a wider
  sweep. The drag is not held to it: the player chooses that view.
- Live (isolated pair, AI Training, Necrion lead, 1440×900): the offset swung 0.9° to 15.1° over 18 s; a 375 px drag
  reached the 70° limit at once and showed both battlers side by side; 6 s later the sweep had taken it back to 22.5°
  on its way down.

## Followers (2026-10-21)

- `stage/followers.ts` `FollowerPool` (`Part3.followers`): one creature billboard per owner trailing its path history,
  updated in the part-3 hook after the actor pool; walker slots 48..63 for the world effects (`STEPS.slots` 64,
  `combinedWalkers(actors, followers)` is WorldFx's walker source). No new material or program: a follower is a
  billboard on its atlas's material; its size is 0.72 of the §10.4.3 size, capped at 1.5 m.
- The Fire lead's light is one `PointLight` created with the pool (castShadow false, intensity 0), so the light set is
  fixed from the warm-up frame; `setLight` only changes its intensity and position.
- `CharacterPool.setLift(id, m)` / `groundAt(x, z)`: a lifted actor's feet float, its decal stays on the ground and it is
  skipped by `forEachWalker` above 0.2 m.
- `BillboardPool.releaseSingle(atlasId, px)` / `singlesBound()`: a follower's party single is released on its own (not
  through `releaseAtlas`, which would also drop a full-atlas bind the client's residency holds).
- `WorldFx.field(kind, ...)` and its `WORLD_BURSTS` recipes (flame, smoke, dig, dive, diveMark, bubble, sense, senseRing,
  wanted, wantedRing, gust): the same particle pool.
- `ObstacleSpec.kind` 'bramble': a knot of four of the biome's bushes (`buildBush`), hidden once cleared.

## Camp bases (2026-10-22)

- `ZoneSpec.camps` / `ZoneHandle.camps` (`CampsHandle.set` / `shown`): every slot holds one prebuilt object per trophy
  kind (5 x 3 plus the banner per camp, all hidden), so showing a trophy is a visibility flip, never a build mid-frame.
- `zone/generators/trophies.ts` reuses the set's builders (crystal housing, brazier, lantern, crate) and composes the
  wanted board, the scar stone and the banner from `box` / `beam` / `lathe` with the set's own surfaces, all of which
  `setSurfaces` already binds, so no surface or program is new to a route. No collider footprint: walk-through.

## Performance and load time (2026-10-25, deviations from §10.3.2 / §10.7.5)

Measured on an i7-10750H + GTX 1650 at 1920 × 1080, DPR 1, mirevale at noon in the client harness. GPU timestamp
queries under-report badly on this adapter (`probe.gpuFrameMs()` said 2.6 ms against ~16 ms real): measure real GPU
time by draining the queue, running one `tick()` and timing until `device.queue.onSubmittedWorkDone()`.

### Local-light packing (deviates from §10.3.2 "every light rendered every frame")

- `LocalLightsNode.update` (`lighting/layout.ts`) packs only lights that can reach a visible fragment: lit
  (colour × intensity > 0) and, with a range, a range sphere inside the camera frustum (`localLightReaches`). The loop
  bound is the packed count (`packedCount`), so by day (§10.3.5 multiplier 0) the zone's lamps cost nothing and at
  night off-screen lamps cost nothing. Order is registration order. ~4.3 ms GPU per frame at noon in mirevale (21
  dark lamps looped by every lit fragment).

### Shadow update staggering

(Superseded in its numbers by "Cheaper shadows and reflections": 2 cascades, schedule `[0] [1] [0] []`.)

- `LightRig.scheduleShadows(camera)`, called per frame in `frameSteps` step 2, sets each CSM cascade light's
  `shadow.autoUpdate` from `CASCADE_SCHEDULE` (`[0,1] [0,2] [0,1] [0,3]`): the near cascade every frame, 14–34 m every
  2nd, the far two every 4th; 2 of 4 maps per frame. Every cascade renders after a camera jump (> `CASCADE_JUMP_M`), a
  turn or sun turn (`CASCADE_TURN_EPS`), a projection change, `setSunShadowMap` or `updateFrustums`.
- Correctness rests on three 0.186: `ShadowNode.renderShadow` is the only place a shadow-casting light's
  `shadow.updateMatrices` runs (`lightShadowMatrix` re-derives only for `castShadow !== true`), so a skipped cascade's
  map and matrix stay paired and lag a few frames without swimming.
- Main thread 27.6 → 11.7 ms per frame, shadow draws 299 → 126, 32 → 50 fps.

### Lit shaders without spot shadows (deviates from §10.3.2 / §10.7.5)

- No punctual light renders a shadow map. The layout's 2 shadow spot slots (`LIGHT_LAYOUT.shadowSpotSlots`,
  `reservedShadowLights`, `idleShadowMap`, `castsShadowMap`, `slotLightsInUse`) are gone; a `castShadow: true` source
  is a looped local light and still counts against the content budget's 8. The arena beacons (`battleStage.ts`) and
  the evolution sequence's borrowed beacon cast none either (`armWarmupShadows`, `beaconShadowsLive`, the warm-up
  shadow frames are gone). `LIGHT_LAYOUT.maxLocalLights` 32 → 40.
- Each shadowed spot inlined ~88 lines into every lit fragment shader (projection, 5-tap PCF, the direct-light call),
  four of them, lit or not. Largest lit fragment shader 102 → 69 KB, all shaders −27 %, boot compile ~26 s → ~17–21 s.
- Visual cost: lamps and beacons light but cast no shadows; the sun's CSM still casts every world shadow.
- `stats.ts` `dumpZone` lost `extraLights`; `countPunctualLights` lost the `ewaIdle` skip (only idle slots set it).

### Occluder fade bound (`materials/occlusion.ts`)

- The foreground volume faded everything taller than `fgHeightM` and more than `fgNearM` ahead of the player, with no
  bound beside or below the sight line: town roofs in the lower screen dithered away and showed hollow interiors. It
  now fades only within `fgSideM` (3.5 m) of the camera → chest line sideways and no lower than `fgBelowM` (1 m) under
  it, each eased over `fgRampM`. The real-occluder capsule is unchanged.

### Boot-time zone prepare

- `RendererOptions.beforeWarmUp(host)` runs right before step 8's warm-up compile (a throw is logged in dev and
  swallowed). The owner starts `prepareZone(spec, { eager: true })` there so the zone's texture fetch and build run
  while the main thread would otherwise wait on the GPU process; `loadZone` adopts it, a wrong guess is dropped there.
- `eager`: `ZoneSystem.prepare` uses `PREPARE_EAGER_SLICE_MS` (32 ms) slices yielding a task (`nextSlice`) instead of
  8 ms slices per frame (without this the boot prepare was slower, 40.6 s against 34.6 s); `prepareZone` compiles the
  near units at `COMPILE_CONCURRENCY`, then the far ones in background slots. Playable ~8 s sooner (34.6 / 42.5 s →
  24.8 / 36.5 s).
- Side effect: the eager near compile usually lands inside the warm-up, so `captureBaseline()` includes the prepared
  zone's programs / geometries. Only the harness `info()` reads `baseline`, and only `?bootprep=1` sees it raised.

### Splat lookup index (`zone/layout.ts`)

- `splatAt` builds a per-context index on first use (module `WeakMap`): road segments in flat arrays, precomputed
  cos / sin per building / pocket / grass patch, and a lazily filled 4 m grid of the segments and buildings that can
  decide a sample in that cell (1-Lipschitz bound with margin; an exact nearest-segment search, not a radius cut).
  Kept candidates run the same arithmetic in the original order, so every output is bit-identical
  (`test/splat-index.test.ts` holds the frozen old version; `EWA_SPLAT_FULL=1` checks every sample of all 21 zones).
  All zones 4.2 s → 1.5 s; mirevale ~195 → ~85 ms.

### Water backdrop without transmission (deviates from §10.5.6 "MeshPhysicalNodeMaterial with transmission")

- The water is still a `MeshPhysicalNodeMaterial` (opaque, IOR 1.333, roughness / foam fades unchanged), but
  `transmission` is 0. In three 0.186, transmission > 0 makes `PhysicalLightingModel` sample
  `viewportOpaqueMipTexture()`: per render, `ViewportTextureNode.updateBefore` → `Renderer.copyFramebufferToTexture`.
  `WebGPUBackend.copyFramebufferToTexture` ends the scene pass (4 HalfFloat MRT targets + depth), copies, builds the
  whole mip chain and reopens the pass with `loadOp: load`. Then every water fragment runs `getIBLVolumeRefraction`
  with a two-level bicubic tap (`textureBicubicLevel`).
- `materials/waterBackdrop.ts` rebuilds the same term on three's own hook instead. `backdropNode` is
  (1 − EnvironmentBRDF) × `diffuseContribution` × the backdrop, which is `getIBLVolumeRefraction` with the water's
  zero thickness. `backdropAlphaNode` is `tr × (1 − h) × (1 − foam) × weight`. `LightsNode` mixes the diffuse toward it
  exactly as for transmission, and the material stays in the transparent list as before. The backdrop is one shared
  `ViewportTextureNode` subclass in `SharedUniforms.waterBackdrop`, so there is one copy per render however many
  water materials read it. It is read with one trilinear tap at three's LOD (log2(width) × roughness × 0.666, so a
  harvest-roughened water still sees a blurred bed). The tap is shifted by (final − geometric) view normal × 0.012
  UV, ramped in over the first metre of depth (none at the bank). three's thickness-0 transmission had no shift.
- A lower-resolution copy is not possible through three's API: `copyFramebufferToTexture` is a `copyTextureToTexture`
  of equal extents (only a sub-rectangle), and nothing else can split the scene pass. It would not help anyway: a 1 × 1
  copy cost the same as the full copy with mips (see below). The cost is the pass split.
- `QualityProfile.waterBackdrop` is `high` only. `setWaterBackdrop(b, false)` (`medium` / `low`, applied in the renderer's
  constructor and `setQuality`) zeroes the weight uniform and sets a flag that makes `updateBefore` return before the
  copy. The scene pass is never split, and the texture stays its 1 × 1 placeholder (or the last copy). There is one
  water program either way: switching compiles nothing, and the boot program count (119 in tide_route) is unchanged.
- Measured on an Apple M2 Max (not the GTX 1650), 1920 × 1080, DPR 1, `high`. Harness `tide_route` (harvest thinning)
  at noon, `place(22, -50)`, heading 0, zoom stop 2, about 85 % of the frame water. Real GPU time (drain the queue,
  `tick()`, until `onSubmittedWorkDone`), medians of 240 frames, interleaved rounds:

  | Case | ms / frame |
  |---|---|
  | before: three transmission (full copy + mip chain + bicubic) | 9.1–9.5 |
  | before, mip generation off | 9.1 |
  | before, a 1 × 1 copy (pass split, no bandwidth) | 9.2 |
  | before, copy skipped (transmission still shaded) | 7.2–7.3 |
  | before, transmission 0 (no backdrop at all) | 6.4 |
  | after, `high` (backdrop on) | 8.3 |
  | after, `high` without mips (not adopted, the bed loses its rough-water blur) | 8.0 |
  | after, `medium` / `low` (backdrop off) | 6.1–6.3 |
  | after, backdrop node removed from the graph | 6.2 |

  On this GPU the saving is −1.1 ms on `high` and −3.1 ms on `medium` / `low`. On an immediate-mode GPU such as the
  GTX 1650 the pass split is cheaper and the copy bandwidth a larger share; it has not been re-measured there.
- Visual: before / after at `high` match by day and at night with the moon glints. Without the backdrop the water
  reads a little lighter and bluer (no darker bed mixed in).

### Cheaper shadows and reflections (deviates from §10.3.1, §10.2.4 / §10.2.2 clearcoat, §10.8.3 GTAO)

The user's call (2026-10-25): shadows and reflections may get blockier on `high` too, judged from the default diorama
camera only, to run on an i7-10750H + GTX 1650 at 1080p. Geometry, textures, characters, sprites and UI are unchanged.

- (Superseded 2026-10-27 by "Cached sun shadows" below: no cascades at all now.)
- **2 sun cascades instead of 4** (`lighting/rig.ts`): `CASCADE_SPLITS_M` `[44, 160]`, `CSM_OPTIONS.cascades` 2. The
  diorama camera (FOV 28°, pitch −52°, distance 20 / 26 / 34 m) sees view depths of ~17–25 / ~22–32 / ~29–42 m, so
  the old splits put everything on screen into the 14–34 m and 34–72 m cascades and the 0–14 m cascade, rendered every
  frame, held almost nothing visible (34 shadow draws a frame). The 0–44 m cascade now covers every zoom stop.
  `CASCADE_SCHEDULE` `[0] [1] [0] []`: the near one every 2nd frame (the cadence the player's own cascade had before),
  the far one every 4th, 0.75 map renders a frame and never 2. Jump / turn / sun-turn / projection refreshes unchanged.
- **Map sizes**: `QualityProfile.sunShadowMap` is the near cascade's edge, the far one gets `FAR_CASCADE_SCALE` (½):
  `high` 1536² + 768² (was 4 × 2048²), `medium` / `low` 1024² + 512² (was 4 × 1024²). The cascades are cloned from the
  sun's shadow on the CSM's first build, so `LightRig` keeps the sizes and writes them onto the cascade lights in the
  next `scheduleShadows` (`cascadeMapSizes()` reads them back). Live, no recompile. Shadow depth memory 64 MB → 11.8 MB at
  `high` (depth only; three's per-cascade colour attachment shrinks with it).
- **No clearcoat lobe** (`materials/graph.ts` deviation 7): `surfaceStructure` never returns `physical`; cobble, slate
  roof, obsidian, wet rock, wet flagstone and insulator glass render on `MeshStandardNodeMaterial`. The coat folds into
  the base roughness: `mix(rough, coat.roughness, sat(mix(coat.base, coat.wet, wetness) × COAT_GLOSS))`, `COAT_GLOSS` 3
  (a wet cobble ~0.22, a soaked slate roof 0.18, obsidian 0.08). The wet darkening, the wet roughness × 0.45 and the
  puddles are unchanged. The physical program evaluated a second BRDF for the sun, the environment and every looped
  local light on every cobble / roof fragment. Programs: the `physical` and `physical+tri` structures are gone.
- **Noise only when it shows** (`materials/weatherSurface.ts`, `materials/clouds.ts`): every lit library fragment ran
  5 Perlin noises whatever the weather (puddles 1, frost 2, cloud shadows 2). Each field now sits in an `If` on its
  uniform (wetness > 0.02, frost > 0, cloud strength > 0; uniform control flow, every fragment takes the same branch):
  a dry day skips 3, a night or an overcast sky also skips the 2 cloud octaves. Below each gate the old graph
  multiplied the noise by 0, so the image is identical; the puddle and coarse-frost fields are 2D noise now (3D at a
  constant z before: another pattern of the same scale and cover).
- **GTAO** (`QualityProfile.gtaoScale`, `post/pipeline.ts`): 8 spp at quarter resolution on every preset with GTAO (was
  16 spp at half on `high`). TRAA's temporal filter keeps it smooth; no visible difference from the diorama camera.
  `high` and `medium` now plan the same GTAO stage, so switching between them rebuilds no post graph.
- Kept: PCF (5 Vogel taps + hardware compare) with radius 2, the CSM fade band, the PMREM at 128 and its re-bake rule,
  per-object `castShadow` (see the table for each).

Measured on an Apple M2 Max (not the GTX 1650), headless Chrome, client harness, mirevale, 1920 × 1080, DPR 1,
`high`. Views: the plaza from `(0, 6)`, rig 0, zoom stop 1, at night (0.02) in rain (wetness 1) and at noon. "Frame" =
drain the queue, one `tick()`, until `onSubmittedWorkDone` (median of 200–280 frames, interleaved rounds); "pipelined"
= 20 ticks back to back / 20 (GPU-bound throughput); "main" = the `tick()` call's main-thread ms. Structural levers
(cascade count, filter, fade, noise, clearcoat as a class) were A/B'd over alternating page loads; the others toggled
in one page. This GPU sometimes ran a whole page session at roughly half clock (every number ~2×); those sessions are
left out. Per lever, against the old `high`:

| Lever | Frame ms | Main ms | Look from the diorama camera | Adopted |
|---|---|---|---|---|
| a. 4 cascades → 2 (44 / 160 m), schedule `[0] [1] [0] []`, same 2048² | −1.1 (both views) | −0.7 | Player / prop shadows 2× coarser texels; a tree canopy's dappled shadow thins a little | yes |
| a. maps 2048² → 1024² (4 cascades) / 512² | 0.0 / −0.3…−0.5 | 0 / −0.2 | 1024: softer; 512: blobby up close | 1536² + 768² on `high`, 1024² + 512² below |
| b. 1-tap hardware compare instead of 5-tap PCF | 0.0 | 0 | harder, stair-stepped edges | no |
| b. radius 2 → 1 | +0.1 | 0 | sharper | no |
| b. CSM fade off | 0.0 | 0 | a seam between cascades | no |
| c. clearcoat off (night, rain; 3 materials) | −0.4…−1.1 | 0 | wet cobbles keep their gloss through the folded roughness | yes (folded into roughness) |
| d. a PMREM bake (128) | +1.3 for the one frame it runs | +0.7 | — | no: one bake per ≥ 20 s or 2° of sun, ~0 a frame |
| e. GTAO 16 → 8 spp (half res) | −0.1 | 0 | none | yes (with quarter res) |
| e. GTAO half → quarter res (16 or 8 spp) | −0.3 (pipelined −0.25) | 0 | none | yes |
| f. weather noise gated (dry) | −0.6…−0.7 | 0 | identical | yes |
| f. cloud-shadow noise gated (night) | ~−0.5 | 0 | identical | yes |
| f. all sun shadows off (bound, after the above) | −1.0…−1.2 | −1.0…−1.1 | — | no |

GTAO's saving is under the 0.5 ms bar on this GPU; it was adopted because it is a full-screen pass whose share grows on
a ~4× slower GPU and it is invisible from the diorama camera. Per-object `castShadow` on small scatter was not the
cost: grass, flowers and pebbles already cast nothing; trees, rocks and bushes are a dozen instanced draws. The shadow
draws are buildings (84 material groups in 11 meshes) and props (37 groups); a merged shadow-only proxy per building
would cut them further and is left open.

Whole change, old `high` → new `high`, same views (fast-clock sessions, 2 per side):

| View | Frame ms | Pipelined ms | Main ms | Shadow draws (median frame) |
|---|---|---|---|---|
| night, rain | 10.9–11.2 → 7.9–8.8 | 6.9–7.1 → 4.7–4.8 | 3.4 → 2.6–3.2 | 124 → 80 (0 on 1 frame in 4) |
| noon | 9.9–10.0 → 7.2–7.7 | 5.5–5.6 → 3.9–4.2 | 3.3 → 2.6–2.8 | 120 → 80 |

The prior note measured ~3.5 ms of i7-10750H main thread per cascade render: 2 → 0.75 renders a frame projects to
~4 ms a frame there. Programs after boot settle and in mirevale 125 → 121 (vertex 58 → 56, fragment 67 → 65); the
boot compile 1.34 s → 1.23–1.32 s, the zone compile 0.55–0.58 s → 0.44–0.53 s (one fewer cascade branch in every lit
shader; this machine's shader cache was warm).

Visual (screenshots at the default camera, before / after): at night in rain the plaza reads the same, the lamp pools
and the wet glints on the cobbles stay; at noon the stall's and the player's shadows are softer and the big tree's
canopy shadow is a little lighter and less dappled (visible side by side, not alone); at zoom stop 0 the player's
shadow is a softer blob. First-person sees the 0–44 m cascade at 1536² up close: blockier, accepted.

### Tried and rejected

- Shadows (2026-10-25): a 1-tap hardware-compare filter, a smaller PCF radius, the CSM fade off and a smaller PMREM
  bought nothing measurable (table above). Lowering the cards' alpha cut in the shadow pass did not bring the canopy's
  shadow density back (the colour pass's `alphaTest` still discards there).
- `COMPILE_CONCURRENCY` 12 instead of 4: no gain beyond run-to-run spread (the GPU process compiles largely serially).
- Lower quality presets: barely changed GPU time at 1080p on the GTX 1650.
- Deferring the 83 library warm-up quads: only ~8–27 distinct programs, which the first zone needs anyway.
- A lazy or word-wise `geometryDigest`: ~56 ms over 25 MB; the SPEC defines it byte-wise.

## The Sunken Crypt: `crypt` building, `abyss` hall theme, `clover_sigil` (2026-10-26)

- `BuildingSpec.kind` gains `crypt`: the grand build (arched door, quoins) in bare stone (the style's plinth for every
  wall, no timber frame, chimney, window boxes or windows) with a glowing `lava_glow` lintel and gable disc. The
  seeded draws still run, so the build is otherwise what a landmark of that seed would be.
- `InteriorTemplateId` gains `crypt` (treated as a big hall: hall door width, pilasters, runner to the arena) and
  `InteriorThemeId` gains `abyss` (the cinder set: obsidian floor, wrought iron, void floor runner, eclipse stone walls,
  crimson banner cloth, the lava glow as accent).
- `clover_sigil`: a flat five-leaf clover (heart leaves in the accent on a dark disc, a stem, an iron ring and a
  glowing outer ring with five studs), 5.7 m across, drawn in the floor pass a hair above the arena's runner disc.

## True creature heights (2026-10-27)

- `SpriteDescriptor.sizeScale` became `heightM`: how tall the creature stands (content `SpeciesDef.heightM`, or its
  battle form's). `billboardDims` sizes the card as `heightM / bodyV` (× 1.12 alpha), where `SpriteFrame.bodyV` is the
  share of the 1024² frame's height the creature fills at the atlas's binary alpha (manifest, per side; 0.86 when
  absent). So the creature itself, not its card, is `heightM` tall, from the front and from the back alike; a wide
  sprite (a serpent, a mesadrake) fills less of its card's height and gets a bigger card.
- Ten back sprites are drawn lower and wider than their fronts (astaroth bodyV 0.43 against 0.70, malice, kygra,
  raidori, alloylark, flowbot, devourest, resilithorn, necrogeist, bloomduck). Sized by their own share, astaroth's back
  was a 7.4 m card, 6.4 m wide, and hid a small foe entirely in the live battle check; `cardBodyV` gives such a back the
  front's share, so it keeps the front's scale and stands a little lower from behind.
- `SpriteDescriptor.backFullHeight` opts a species out of that (the client's `BACK_FULL_HEIGHT`): astaroth, at the
  user's call, stands its full 3.2 m from behind too, its spread wings about 6.4 m across (a 7.4 m card); a small foe
  behind it can be hidden.
- The contact decal keeps its old relation to the card (0.6875 of the card's width, 1.1 m on the old 1.6 m card).
- Followers drop the 0.72 shrink and the 1.5 m cap: a follower is its true size. A wide one walks farther back
  (`gapOf`: the owner's 0.45 m radius plus half its body) so a legendary never stands in its trainer.
- The battle inspector backs off for a card past 1.6 m (2.5 m of distance per m of card, 4 m minimum).
- `battle-trainer.test.ts` now covers cards from 0.23 m to 8.3 m (margin past the 4.65 m largest). A giant (card past the old 2.69 m) in doubles stands
  right behind its trainer, and the avatar covers up to 6.6 % of its card there: that case is held to 8 %, every other to 5 %.
- Doubles keep `SLOT_SPACING` 1.8 m: two wide giants side by side overlap, as two 3 m cards already did.

## Detail distance and LOD scale (2026-10-27, not in the SPEC; deviates from §10.5.7's fixed tier distances)

- `zone/detail.ts`: a page-wide detail state the renderer writes (`setDetailDistance`, the focus each frame,
  `QualityProfile.lodScale` on `setQuality`). Client setting Graphics › Detail distance: close 8 m, medium 16 m, far
  20 m, max unlimited (the default, the old look).
- Detail kinds (`DETAIL_KINDS`: `grass_tuft`, `flower_patch`, `rock_b`) carry a per-vertex `ewaDetail` marker on their
  scatter geometry. The marker is part of the attribute layout, so only those kinds key a new node build (their
  materials were theirs alone: no extra programs elsewhere). In `scatterInstance` an instance past the radius
  shrinks to its origin over the last 1.5 m (zero size: nothing rasterises, beauty or shadow). On the CPU a 32 m chunk
  wholly outside the radius sets `ChunkRec.detail` false and the detail kinds leave it out of their tier buffers. The
  flag flips only when the player crosses a chunk edge at the radius, and then it bumps `ChunkSet.generation` like a
  tier change.
- Tall grass is not a detail kind: it marks the encounter patches.
- Ambient motes (`worldfx/ambient.ts`) fade to nothing past the radius and draw at size 0.
- LOD scale: chunk tiers compare `distance / lodScale` with `LOD_DISTANCES`, and building and set-piece `THREE.LOD`
  levels sit at `BUILDING_LOD_LEVELS × lodScale`. high 1 (the SPEC), medium 0.8, low 0.6. The camera sits 20–34 m
  from the player, so at 1 nearly all of the view is tier 0. At 0.6 the far half of the view drops to lod1.
- `buildGroundTuft` gains real lod1 (3 widened cards) and lod2 (2 cards) tiers. lod0 is unchanged: same PRNG draws in
  the same order. Before this, lod1 reused lod0 and there was no lod2.
- Foliage (`isFoliageKind`: trees, `bush`, `tall_grass`) under a finite detail distance takes its tier per instance
  from the focus (`ScatterField.syncFoliage`, never finer than its chunk's tier): within the radius the chunk's tier,
  past it lod1, past 4 × it lod2. It is rewritten when the focus moved 1 m, or when the radius, the chunks or the
  mask changed (a few hundred instances per zone), with the mask applied inline. At max it returns to the chunk path.
  Tiers ≥ `shadowTierLimit` cast no shadow, so lod2 trees and bushes lose theirs: the price of the setting.
  Measured in the mirevale sandbox (diorama, noon): foliage tiers 98 / 317 / 0 → 0 / 13 / 402 at close, scene
  triangles 391 k → 249 k.
- Hand-placed foliage props (`bush`, `flower_patch`, `tree_*` in `ZoneSpec.props`) are no longer merged into the
  chunk's static mesh. They join the scatter field of their kind as untinted instances, taking the zone's scatter
  geometry of that kind, or the first prop's when the zone scatters none. That gives them the per-instance foliage LOD
  above (a merged chunk can only switch as a whole). Their colliders are unchanged. Look change: a hand-placed bush
  shares its shape with the zone's scattered bushes instead of having its own seed's shape.
- Wind (`materials/wind.ts`): the sway and the walker push ease out past the detail distance (the same rim fade), so
  foliage outside it stands still. At max the radius is past every zone and nothing changes.

## Followers keep their back while walking away (2026-10-27)

- `FollowerPool` turned a follower's face to the camera on any frame where it and its owner stood still, and a frame on
  which the owner's feet do not move comes up about once a second (the fixed movement step beating the frame rate). A
  follower walking away flashed its front for a frame or two each time (live: 50 to 60 ms, about every second, on
  tide_route). It now faces the camera only once it and its owner have stood `FOLLOWER.faceFrontAfterS` = 0.3 s
  (`Entry.stillS`). This also lets the client's animated followers keep the back's flipbook while they walk away (client
  "Animated followers"). Test: `followers.test.ts` (a stuttering owner keeps the back; the face after the stand time).

## Integrated GPUs and the WebGL2 fallback (2026-10-27, not in the SPEC; deviates from §10.8.2's 4-target MRT)

Aim: 60 fps on an Intel 13th-gen iGPU, on WebGPU and on the WebGL2 fallback. Not measured yet (the user tests on the
target machine).

- **Scene MRT holds only what the plan reads** (`post/pipeline.ts` `sceneOutputs`): output always, normal for GTAO,
  velocity for TRAA, mask for GTAO / DOF. `high` / `medium` keep all four; `low` writes output + velocity on webgpu and
  output alone on webgl2 (was 4 HalfFloat targets, 32 B a pixel per overdraw). `PostNodes.outputs` names the layout and
  `maskT` is null without a mask. A rebuild whose plan needs another layout replaces the scene pass (`PostStack.nodes` is
  a getter now): every scene program recompiles once, a hitch on a quality switch across the line. Materials' own
  `mrtNode` outputs for a missing target are ignored by three's `MRTNode.setup`. Heat haze without the mask also
  shimmers the player.
- **FXAA on `low` without TRAA** (the webgl2 fallback, or taa off): one pass over the finished sRGB image, last before
  `output` (plan stage `fxaa`, timed as `traa`), instead of SMAA's three.
- **`recommendedQuality`**: the WebGL2 fallback is `low` (was `medium`, which ran GTAO, DOF and bloom there).
- **Slow cascades on `low`** (`QualityProfile.slowShadows`, `CASCADE_SCHEDULE_SLOW` `[0] [] [1] [0] [] []`): the near
  cascade every 3rd frame, the far one every 6th, 0.5 map renders a frame (was 0.75). Each map render is a whole scene
  traversal, the costliest per-draw CPU on WebGL2. A moving shadow lags up to two frames more.
- **`Renderer.setResolutionScale(s)`** (0.25..1): a factor on the pixel ratio after §10.1.3's clamp. Before, the client's
  75 % render scale multiplied the requested ratio and the preset cap swallowed it (DPR 1.25 × 0.75 on `low` = 1). The
  client's render scale and its dynamic resolution go through it.
- **A lost WebGL2 context is recovered** (replaces "a lost WebGL context is out of scope" above): `watchContextLost`
  wraps three's `onDeviceLost`, which its WebGLBackend calls from `webglcontextlost`, and reports it through
  `handleDeviceLost` like a WebGPU device loss (reason `'context-lost'`). The client's E6 recovery rebuilds the renderer
  on the same canvas after restoring the context (client IMPLEMENTATION-NOTES). Seen in a playtest: opening a menu on
  WebGL2 left the canvas empty. Cause found (client IMPLEMENTATION-NOTES): the client's WebGL2 capability probe leaked a
  context per shell render until Chrome dropped the world's; not a renderer bug.

## Cached sun shadows (2026-10-27, deviates from §10.3.1's cascaded shadow maps)

The user's call: most of a zone never moves, so only the player, villagers and creatures need a shadow every frame.
`lighting/sunShadow.ts` `SunShadowNode` replaces the 2-cascade `CSMShadowNode` (and its staggering, `CASCADE_*`,
`CSM_OPTIONS`, `cascadeBreaks`, `updateFrustums`, `QualityProfile.slowShadows`) as the sun's `shadow.shadowNode`.

- **Two maps on the one directional light**, each on a `MapLight` stand-in (the CSM's `LwLight` idea) with its own
  `ShadowNode`. A fragment takes `min(static, actor)`.
  - **Static map**: a world-fixed 144 m square (`SUN_SHADOW_CACHE.staticHalfM` 72) around the focus, every caster but
    the moving ones. `autoUpdate` off; `track()` asks for a render (`shadow.needsUpdate`) only when `staticShadowDue`:
    `refresh()` was called, 60 frames passed, the focus is 16 m from the map's centre, or the sun turned by
    `sunStepRad(sin el)` = `clamp(0.01 sin² el, 0.0002, 0.0035)` rad. That step keeps a 10 m caster's shadow tip under
    ~10 cm of jump per render (a tip moves `h / sin² el` m per radian), so near the horizon it renders every few frames
    and by day the age limit comes first: about one static render a second.
  - **Actor map**: a 72 m square (`actorHalfM` 36) on the focus, re-placed and rendered every frame. Its shadow camera
    renders only `LAYERS.dynamicShadow` (25, new), which the actor bodies (`stage/actors.ts`, the warm-up body too) and
    every billboard quad (`sprites/billboard.ts`) enable next to their own layer. The static map's render skips that
    layer through a wrapped render-object function.
  - Each map fades to lit over its last metres (horizontal distance from its centre: static 54–64 m, actor 26–32 m), so
    no edge line shows. Both are snapped to their texel grid in light space, so a re-centred map does not shimmer.
  - Both shadow lights sit 250 m toward the sun from their centre with a 0.5–500 m ortho camera, as the CSM's cascades
    roughly did, so `SUN_SHADOW.bias` / `normalBias` keep their world-space size.
- **Correctness** rests on the same three 0.186 rule as the staggering did: a shadow-casting light's `shadow.matrix`
  is re-derived only in `ShadowNode.renderShadow`, so the static map's matrix stays paired with its texture between
  renders. `SunShadowNode.updateBeforeType` is NONE (`ShadowBaseNode` schedules a per-render `updateBefore`, whose base
  only warns "Abstract function"); `track()` (`LightRig.scheduleShadows`, frame step 2) does the placing.
- **LOD in the static pass**: three picks a `THREE.LOD` level per rendering camera, and the static camera is 250 m out,
  past every `BUILDING_LOD_LEVELS` distance. The static render turns `autoUpdate` off on every LOD in the scene for its
  duration, so each casts from the level the scene camera chose this frame (a scene traversal, about once a second).
- **Static refreshes**: `LightRig.refreshShadows()` from `refreshSceneCounts` (zone root set, loads, handover) and
  from `ungate` (a compiled chunk becomes visible). Anything else that adds a static caster (a dressed arena, a door)
  shows within the 60-frame age limit.
- **Memory**: `MapShadowNode.setupRenderTarget` gives each map an R8 colour target (three's default is RGBA8, read only
  by `transmitted` shadows, which are off) and a 16-bit depth (the 500 m ortho range quantises to ~8 mm, far under the
  bias). `QualityProfile.sunShadowMap` is now the static edge and `actorShadowMap` (new) the actor edge: `high` 4096 /
  2048 (~60 MB with the colour targets, was ~24 MB for the two cascades), `medium` 3072 / 1536 (~34 MB), `low` 2048 /
  1024 (~15 MB, was ~10). The static texel at `high` is 3.5 cm, the actor one 3.5 cm: the old near cascade's sharpness.
- **What changed on screen**: wind sway is frozen in static shadows between renders (the trees still sway, their
  shadows move once a second). Shadows end 64 m from the player (the far cascade reached 160 m of view depth), which
  only first person can see. Actors beyond 32 m of the focus (the actor pool casts up to `shadowRangeM` 45 m from the
  camera) lose their shadow; the diorama sees ~30 m around the focus.
- **Checked** in the sandbox (headless Chrome, M2 Max), `?demo=lineup`: WebGPU and the WebGL2 fallback (WebGPU hidden)
  render without errors; the static map and the actor map each toggle their own shadows (static: tree, lamp, crates;
  actor: the sheep, the NPCs); 5 static renders in 5 s at a fixed sun; 13 shadow-pass draws in a sampled frame (the actor map; not a benchmark,
  the cascades' ~126 above was mirevale). Same view and time as on `main`: the shadows match.


## The camera rides an actor's lift (2026-10-28)

- `DioramaRigOptions.lift` (wired to the new `CharacterPool.liftOf`): the follow spring's goal is the ground under the
  feet (`feetOf().y − lift`) and the orbit centre adds the lift unsmoothed (faded out with the shot blend). Before,
  the whole feet height sprang with τ 0.12 s: on a 1.2 m / 600 ms jump hop the camera reached 0.92 m, ~180 ms
  after the apex, and read as not following. Measured live after the change (alt pair, Tide Route): the camera's y
  rose 1.20 m with the feet' 1.20 m, frame for frame. Terrain steps still spring; a glide's lift is now tracked
  directly too. The DOF focus was already the feet (lift included). `camera-rig.test.ts` checks the same-frame rise.

## 3D creatures (2026-10-28, not in the SPEC; an alternative to §10.4's billboard cards)

- **What:** every creature sprite id has a hand-written OpenSCAD model (`tools/creature-models/scad/<id>.scad`), built
  into `packages/client/public/creature-models/<id>.glb` + `index.json` (one mesh, 1 m tall, feet on y = 0, facing
  +Z, COLOR_0 = linear vertex colour with the glow mask in alpha, quantized + meshopt). `BillboardPool.setModels(on, scope?)`
  draws a creature's body in place of its card, per scope: `'world'` (the default of every creature) and `'battle'`
  (`setModelScope('battle')`: the battle stage's battlers and the client's watched battles). The client's graphics
  settings "Ewamons overworld" and "Ewamons in battle" (both default 2D) drive the two.
- **Ahead of a battle:** `BillboardPool.preloadModels(ids, scope)` loads bodies (and compiles their keepers) one after
  another before a creature asks for them; the client calls it with both teams at a battle's start (2026-12-23).
- **A held entrance (2026-12-23):** a battler told to `enter` while its body is still on its way stays out of sight (at most
  1.5 s) and enters when the body lands, instead of standing there as a card that pops into 3D. Any other pose, or the
  end of the wait, shows the card as before; a body that lands later takes over without a second entrance.
**A held entrance, on cards too** (2026-12-24): a battler's card shows only once its material is compiled ("First sight"), and that took longer than the
450 ms entrance: the first command of a battle opened over an empty ring. `setPose('enter')` now waits for the card as it did for a 3D body
(`CreatureBillboard.arrived`), and past the 1.5 s the card enters uncompiled: a hitch, never an empty place. `BillboardPool.warmCards(ids)` compiles
bound atlases ahead; the client calls it for the party as a zone loads and for both teams as a battle starts.

- **Length limit (2026-12-23):** a body is scaled by its species' height, so a long, low one gets huge. `lengthFit` shrinks
  a body longer than `CREATURE_MODEL.maxLength` (1.65) times its height to that length; only mesadrake (2.15) is.
- **One skeleton length (2026-12-23):** `evenSkeleton` pads every rig to `RIG.bones` (48) entries by repeating its first
  bone. three keys a skinned program by the bone count; the 216 rigs had 32 different counts, so nearly every new
  creature built programs of its own. Measured on the opening of one arena battle (12 species, dev build, same load):
  tasks over 50 ms 18 → 9, their sum 2.1 → 1.2 s, the longest gap 0.72 → 0.49 s, frame rate unchanged. A rig above
  48 bones still works, with programs of its own: keep creatures at or under it (SCULPTING.md, "Budget": about 45).
- **One creature, two looks:** `SpriteDescriptor.model` (optional, added) names the body. The body is a mesh in the
  same pooled rig as the card (`group = [quad, decal, body]`) and **shares the card's per-object record**, so the one
  model material (`sprites/creatureModels.ts`) reads the same `hueShift / satMul / lightMul / hurt / dissolve / glow /
  alphaGlow / sharp / typeColor`: variant and shiny palettes, the hurt flash, the faint dissolve (holes in model
  space), the type rim, the sun's rim, alpha shimmer, shiny sparkle and the evolution glow work for every caller
  unchanged. No caller had to change except followers (`setHeading`).
- **Loading:** the card stays up until the body has loaded (`createCreatureModelSource`: `index.json` once, each GLB
  once through `GLTFLoader` + `MeshoptDecoder`, geometry shared by every creature of that id). The atlases bind as
  before (the card is the fallback and the 2D mode), so texture residency is unchanged; bodies add ~150 KiB of
  geometry per species seen. A missing or failed model keeps the card.
- **Size and pose:** the body stands `heightM` (× 1.12 for an alpha, × `setSizeMul`), takes `lift`, `bob` and
  `scaleY` from the pose, and the group's lunge offset like the card. `topWorld` uses the body's height.
- **Facing:** `setHeading(yaw)` (followers: where they walk; null once they have stood `faceFrontAfterS`), else the
  pose axis once `setPoseAxis` was called (battlers face their foe), else the camera: a front faces it with a
  three-quarter turn (`CREATURE_MODEL.frontTurn`, like the sprites' fronts), a back turns away.
- **Glow:** the GLB's alpha is the emissive mask, set by the build with the sprite pipeline's rule per colour (HSV
  value ≥ 0.92, chroma ≥ 0.4, most vivid first up to 8 % of the surface) plus per-colour `GLOW` / `NOGLOW` markers in
  the scad. Emissive = mask × albedo × 1.35 (`CREATURE_MODEL.emissiveGain`, the card's 1.8 bloomed whole glowing
  surfaces white).
- **Cost:** 2.6k to 33.5k triangles per body (median 16.8k), 30 MiB of GLBs for 203 ids. A crowded zone draws a few
  hundred thousand creature triangles; there is no LOD yet (a far creature could fall back to its card).
- **Tests:** `sprites.test.ts` "3D creature bodies" (off by default; card until loaded; shared record; one load per
  id; heading / axis / faint). Checked in the sandbox (`?demo=legends|battle`, `&models=0` for the cards).

## Rigged creatures (2026-10-28, not in the SPEC; the first one is Flowbot)

- **What:** a 3D body can carry a skeleton and named animation clips. `tools/creature-models` rig.mjs turns a static
  `<id>.glb` plus `rigs/<id>.mjs` (joints, a per-triangle part rule, extra expression geometry, clips as functions of
  time) into `<id>.rig.glb`: skin weights (one joint per triangle, blended across the seams between parts since
  2026-11-03, so a turning part stretches the skin instead of cracking the hollow union), the clips baked at 30 fps, resampled,
  quantized + meshopt (filter mode: quaternion / exponential keys, octahedral normals). `index.json` serves the rigged
  file (`rig: true`) in place of the static one, which then lives in `tools/creature-models/glb/` as the rig's input (not
  shipped). Any skinned GLB with clips of these names plugs in the same way (a
  Blender export works too).
- **Smooth weights (2026-12-22):** a sculpted creature (`tools/creature-models/sculpt/<id>.mjs`, first Zenryu) brings up to
  four joints per vertex of its own instead of the part rule; the file format and the game side are the same.
- **One timeline (2026-10-28):** rig.mjs bakes every clip into ONE animation, clip after clip, with `{ ewaClips: {
  name: [start, end] } }` in its extras (three puts them in the clip's `userData`). `splitClips` (creatureRig.ts) cuts
  it into the named clips when the GLB loads, every track keyed at both ends of its span; a GLB with ordinary separate
  clips passes through. One track per moving channel instead of one per channel per clip took Flowbot's glTF JSON
  from 98 KB to 15 KB and the file from 293 to 142 KiB.
- **Clip names are the contract** (`sprites/creatureRig.ts`): `idle` and `walk` loop (walk while the feet move faster
  than `RIG.walkSpeed`, measured from `setPosition`, its rate following the speed); `sleep` loops instead of `idle` for
  one put to bed (`setAsleep`, 2026-12-25; so far only Marmug's rig has it), `idle_*` are fidgets, one every 6
  to 13 s while idling (deterministic per id); `windup`, `lunge`, `hurt`, `recoil`, `faint`, `celebrate`, `enter`,
  `exit` play once on `setPose`, stretched to the pose's ms. `faint` holds its last frame and `setFaint(p)` scrubs it;
  a `windup` with no follow-up holds 0.6 s. A pose without a clip keeps the loop. Every clip carries a track for every
  channel any clip moves, so a cross-fade never falls back to the rest pose.
- **Per creature:** `CreatureBillboard.refreshBody` clones the template (`SkeletonUtils.clone`: own bones, skeleton and
  `AnimationMixer`; geometry shared) into the body group in place of the static mesh, with the pool's one model
  material and the card's per-object record, so palettes, hurt flash, dissolve, rims and glow work unchanged (the
  skinning node runs before them, so the dissolve holes ride on the moving parts). The card's own lift / squash /
  lunge still move the body as a whole on top. The culling sphere is the template's skin in its rest pose, measured
  once per rig and padded × 1.5 (`RIG.boundsPad`); every body gets a copy.
- **Invisible after a switch (fixed 2026-12-11):** each body used to measure its own skinned bounds on its first
  update. three's `computeBoundingSphere` skins with the bones' world matrices and maps back with `bindMatrixInverse`,
  which only `SkinnedMesh.updateMatrixWorld` refreshes (`updateWorldMatrix` does not). A body swapped in (a battle
  switch, a new follower) is updated by the frame hook before its first render, so the inverse was still the
  template's: the sphere landed 7 to 16 m off the creature (sandbox battle, 8 species) and the body was culled for
  good whenever the camera did not happen to see that spot. A body appearing mid `enter` (a floater's starts at a
  quarter of its size) would also have measured too small. The rest-pose sphere depends on neither, and the per-body
  CPU skinning of every vertex is gone from the switch-in frame.
- **Flowbot:** 23 joints (pelvis, legs, torso, monitor head, face, three eye sets, mouth, two 3-joint arms, six
  lightning bolts), 13 clips, 142 KiB (the static GLB is 108 KiB). Its hover drum is gone from
  the scad (2026-10-28, with the other creatures' platforms), so Flowbot stands on its own feet; its clips keep the
  feet planted (a stride with a hip dip for `walk`). The ^ ^ and x x eyes are extra boxes the scad never had, hidden
  at scale 1e-4 until a clip shows them.
- **No card bob on a rigged body:** the card's idle bob (`bobOffset`) stays off a rigged body; on top of the clips'
  own motion it read as shaking.
- **Not yet:** the skinned program is not in the warm-up frame (the first rigged body on screen compiles it); no LOD.
- **A far body sleeps (2026-12-11):** `CreatureBillboard.setRigAwake(false)` skips the clip player's step, so the body
  holds the pose it stands in and its mixer costs nothing per frame. The client turns it off with `setFlipbook(false)`
  for creatures standing far from the player (trainers' partners, leaders' aces, ambient creatures; client
  "Creatures standing in the world"). Default on: battlers and followers never sleep.
- **More rigs (2026-10-28):** Joeyjab, Moflame, Puffinch, Malice and Serpyre, one per body-plan template
  (`tools/creature-models/rigs/lib/`: biped, quadruped, bird, floater, serpent; ANIMATING.md).
- **Tests / check:** `creature-rig.test.ts` (clone per body, walk / idle, poses, holds, fidgets, the pool swap, no
  card bob, `splitClips`, the rest-pose sphere, a body swapped in away from the origin stays in the frustum).
  Sandbox `?demo=battle&auto=0`: `part3.swap(side, species)` switches a battler as the client does.
  Sandbox `?demo=rig&species=flowbot` (a button per clip, a second one gliding round; `part3.rig.scrub(clip, t)`
  freezes a frame for screenshots).

## NPC models (2026-10-28, not in the SPEC; the Mire Route foosball club)

- `stage/npcModels.ts` `NpcModelStage` (exposed as `Renderer.npcModels`, a no-op on hosts without it) draws rigged set
  pieces built by `tools/creature-models --npc` into `/npc-models/` (`RendererOptions.npcModelsUrl`, default
  `'/npc-models/'`, null = none): people and props that are not actors (no character body, gait or nameplate). The client
  places them per zone with `set(specs)` (`[]` clears) and plays a clip with `play(id, name)`.
- Each model is a `CreatureRigPlayer` on its own clone, so the creatures' clip contract holds: `idle` loops (here: playing
  the table), an `idle_*` fidget now and then, any clip once on demand (`talk`, `cheer`). They never move, so `walk`
  never plays. The GLB is 1 m tall and keeps the scad origin (a person's feet, the table's centre), front +Z;
  `heightM` scales it back. One vertex-colour `MeshStandardNodeMaterial` for all of them (no palette, rim or glow).
- Never frustum-culled: a skinned mesh's computed bounds (bone matrices in world space) land off the model once it
  sits in a moved, scaled group, and three culled the table while it stood in plain view. Seven set pieces cost nothing.
- Ground: the bundle's `setGround` stands them on the zone collider's `sample`.
- The sandbox places the club whenever it loads `?zone=mire_route`. Test: `npc-models.test.ts`.

## Team Ewamon HQ (2026-10-30, not in the SPEC)

- New interior prop kind `whiteboard` (a white face in a metal frame, marker scribbles, a sticky note, the tray; it
  casts). The team's desk and the four are `NpcModels` placed by the client only while the player is in their house,
  so the stage needed no visibility switch. The sandbox places them on `?zone=mirevale&interior=mirevale.house5`
  (`window.__ewaNpcModels.play(id, clip)` to try a clip).
- `NpcModelSpec.glow` (opt-in): a second material reading the vertex alpha (the build's glow mask, as on the creature
  models) as emissive × 1.35, so the desk's monitors and the house front's string lights light up at night. The
  foosball club stays on the plain material: its builds auto-marked some bright colours, which would start glowing.

## Bicycle (2026-12-10, not in the SPEC; the bike key of Phase D11)

- `stage/mounts.ts` `BikeBody`: a red cruiser built by `tools/creature-models --npc` (`scad/npc/bicycle.scad`,
  `rigs/npc/bicycle.mjs`) into `/npc-models/bicycle.rig.glb` (61 KiB, under the total line; the KayKit `models/` set
  is untouched). Six joints: `frame`, `wheel_front` / `wheel_rear`, `crank` with `pedal_l` / `pedal_r`, rigid parts
  (`seams: false`). Its `idle` / `ride` clips exist for the pipeline's contract only: the pool turns the joints itself.
- Since 2026-12-23 the bike is drawn 1.28 times as big as it is modelled (`BIKE.sizeK`) and seats each rider by the height
  of their own hip joints: it was sized for the short legs of the KayKit set ("The sculpted people" below).
- `ActorPool.setMount?(id, 'bike' | null)` (optional in the contract, absent on fakes). The `CharacterPool` takes the
  NPC-set source as `mounts` (wiring.ts shares one source with `NpcModelStage`), loads the bike once on the first
  rider, and keeps freed bodies for the next. No model = the rider stays on foot with one warning.
- Per frame, blended by the mount weight (`BIKE.blendRate`): the bike stands at the feet, turned to the facing and
  rolled into turns (yaw rate × speed, capped); the wheels turn by the ground covered (spin capped: eight spokes alias
  past ~22° a frame), the crank by a 2.2 gear (cadence capped), the pedals counter-turn level. The rider's root is
  raised onto the saddle, the walk / run / emote clips are held off, and after the mixer `boneAim.ts` poses the body:
  spine and chest lean forward, the head looks ahead, two-bone IK puts the wrists on the grips (elbows out) and the
  ankles on the pedal joints (knees forward), the hands and feet aimed by `aimBone`.
- The client mounts the player while `biking` and not in a battle or the arena (World3D), remote players by their
  synced `biking` flag. `boneAim.ts` holds `aimBone` / `tiltBone` (moved out of actors.ts) and `twoBoneIk`.
- Test: `actors.test.ts` "the bicycle".

## Riding (2026-12-20, SPEC §10.7.9 "Riding"; Ewa Utopia)

- No mount model: the ridden creature is the trainer's own follower. `FollowerPool.setRidden(owner, true)` drops the
  trailing path and stands the follower at the owner's feet each frame (`carry`), heading where the owner moves; let go,
  its history is cleared so it re-places behind the owner. `seatOf`: see "The rider on its back" below.
- `CharacterPool` mount `'ride'`: `rideW` blends at the bike's rate toward 1 while a seat is set and the actor is not on
  open water; the root rises until the hips are on the seat (times `rideW`), the gait clips are held off (the rider sits still), and `poseAstride`
  aims the legs round the back and the arms down to the shoulders with `aimLimb` / `arm`. No bike body is touched.
- Tests: `actors.test.ts` (seated at the seat, capped, standing again), `followers.test.ts` "riding".

## The rider on its back (2026-12-24, deviates from SPEC §10.7.9 "Riding": no `seatFrac` 0.58, no 2.4 m cap)

- What was wrong: 0.58 of the card height went to the rider's FEET, so everybody hovered a leg's length (0.6 m) over a guess.
  The seat is now where the hips go (`RIDE_HIP_ABOVE_M` under the hip joints, `hipRestY` of that person taken off), and it is
  measured on the creature.
- `sprites/creatureSeat.ts` `seatOfRig`: once per rigged body, the first time it is ridden (5 to 20 ms in node), nine rays go
  straight down over the seat on the resting 1 m model; the median hit is the back's height (a spine between them does not
  count). Heads, crests, wings, tails and limbs are looked through by bone name. Front to back it is `SEAT.z` (0.11 behind the
  middle, just behind the neck); `SEAT_AT` holds the seven species whose shape says otherwise: the shell (Verdatide), the mesa
  (Mesadrake), the crown of two birds without a neck (Hoarfrowl, Ravenmourne) and of Aonred's cowl, and two slim ones.
- `CreatureBillboard.seat(out)` carries that point with the trunk bone under it, so the rider moves with the walk and the wing
  beat. `FollowerPool.saddle` stands the creature so that the seat, not its middle, is under the rider (eased at
  `seatRate`, so a sway does not slide its feet); its feet keep their own ground within `seatStepM`.
- `wide`: how slowly the back falls away 0.15 and 0.24 to the side. On a shell or a mesa the legs lie on it instead of hanging
  through it (`setSeat(id, m, wide)`).
- Cards (3D creatures off): nothing to measure; `CARD_SEAT` of the card's height, again for the hips.
- A new ridable species needs nothing; look at it once, and give it a line in `SEAT_AT` if its shape misleads.
- **In the air** (`CreatureBillboard.setAloft(m)`, from the follower pool: a flight, a glide, a leap, the walking hop): the contact
  shadow lies on the ground below, 6 % wider per metre and fading to nothing at 12 m. A rider has none of their own.
- Tests: `creature-seat.test.ts` (all 25 species with their shipped bodies and a shipped person: the hips within 0.12 m of the
  posed skin, on the ground and in the `fly` clip), `followers.test.ts` (the shadow), `actors.test.ts`.

## Skyrend's shrine from below (2026-12-24)

- `sky.ts` `tierRoof`: the tiles are a one-sided lathe, so from under the eaves one looked through both roofs and the upper block hung in
  the sky. Each tier has a flat soffit in the shrine's own marble (4 quads, no new surface, no draw call), and the upper block goes down
  into the lower roof (it ended 0.35 m over the tiles). No footprint, light or place changed. Test: `sky-shrine.test.ts`.

## Surf pose (2026-12-10, not in the SPEC; Phase D8 surfing)

- On open water (`setGround`'s water probe, the same test that lays the ripple ring) every actor stands on a surfboard:
  `stage/mounts.ts` `BoardBody`, an NPC-set model (`tools/creature-models` `scad/npc/surfboard.scad`, a one-joint
  `rigs/npc/surfboard.mjs`) in `/npc-models/surfboard.rig.glb` (19 KiB): a 130 cm sky-blue fun board with a coral
  rail, a cream stringer and a tail pad. Loaded once on the first surfer, freed bodies kept for the next; no model =
  the old flat stand on the water with one warning. No client change: the pool sees the water itself.
- Per frame, blended by `SURF.blendRate`: the board floats at the water level (`sinkM` under it) with a slow swell
  (bob, pitch, roll; each slot out of step), its nose up with speed. The body stands on the deck, lowered
  `crouchM` (bent knees) and turned side-on (`stanceYaw`, left foot to the nose); the walk / run / emote clips are
  held off (the board carries the surfer). After the mixer: a small forward lean, the head turned to look along the
  travel, the arms out for balance (`arm`), and two-bone IK puts the ankles on two deck spots fore and aft of the
  centre, knees forward and out. A bike gives way on water (the mount comes back ashore).
- Test: `actors.test.ts` "the surf pose".

## Arena battle framing (2026-12-10, not in the SPEC; deviates from §10.7.4's 28° battle lens in the PvP arena)

- The plain battle framing (T2) looks ~16° down at its frame top, so in the stadium (see "Arena backdrop") it showed
  mostly the ring's floor and the bowl only on cut-aways. `CameraRig.setArenaFraming?(on)` (optional in the contract)
  switches battle shots to `camera/battle.ts` `arenaFraming` through a wider lens, `ARENA_FOV_V` = 44°.
- The camera stays where the stands were built for it: the −28° cone (BATTLE_PITCH), 12–22 m out, every cue as
  before, so the backdrop's corridor guarantee holds. Only the lens and the view's tilt change: `arenaFraming` keeps
  both battlers in the same band above the DOM panel as `battleFraming`, tilts the view no lower than the near feet
  need, and takes the smallest distance at which the frame's top also shows `ARENA_BOWL_*` (the seated heads about
  four rows up behind the far battler) with a 1.5° margin. At the nominal 1.6 m battlers that is ~13 m, the near
  battler ~17 % of the frame height (the plain framing: ~25 % at 14 m, no crowd).
- The lens blends with the shot (28° → 44° over the push-in, back over the release); an inspector shot and the diorama
  keep 28°; first person sets its own. The client turns it on in `mountArenaBackdrop` and off in its dispose; the
  sandbox's `?demo=arena` does the same (`&arenaframe=0` shows the plain framing for comparison).
- Tests: `battle-framing.test.ts` "Arena battle framing", client `arena-backdrop-camera.test.ts`.

## First frame and bike handover (2026-12-10; deviates from §10.1.2 step 8, amends "Handover prepare")

HANDOFF open items 4 and 5. Spec amendments: `10-render.md` §10.1.2 step 8 and "Handover prepare", `20-client.md`
§20.10.3 "Handover prepare" (CHANGELOG 2026-12-10).

**Where the first frame went.** `first-frame.spec.ts` now prints the boot marks (`ewa:boot`, `ewa:gpu-init`,
`ewa:materials-ready`, `ewa:warmup-*`, `ewa:renderer-ready`, `ewa:boot-prepare*`, `ewa:zone-*`), the
renderer's compile stats and, with `EWA_FF_PIPES=1`, every `createRenderPipeline(Async)` with its duration and the
mesh it was for, plus long tasks. Mirevale cold, 50 Mbit, dev iGPU, under heavy machine load (other sessions): page and
`/me` 2.3 s, step 8's compile 8.5–13.4 s for 95 units, renderer ready to zone load 2.4 s, the zone's phase 1 3.8 s for
78 units; total 19.0–35.4 s over four runs. Step 8 created only about 20 real pipelines; the slow ones were the library
warm quads (grove bark, leaf, moss and cobble about 3 s each, water_pond 4.7–5.4 s, lantern_metal 1.6 s), on a quad
layout no zone mesh shares, so the zone compiled its own pipelines for the same materials anyway.

**`RendererOptions.deferWarmUp`** (the client sets it; the harness and the sandbox keep the full step 8 and the
programs baseline the leak tests read). Step 8 pre-compiles and draws only the subsystem warm objects; the library
quads, the objects flagged `ewaCompileDeferred` (beacon housing) and the persistent arena are kept in `warmPending`
and hidden during the warm-up frame. They compile through the background queue after the boot zone's phase 1 (or an
adopted prepare's phase 1), are handed back when a `loadZone` interrupts them, and are dropped when a cold
`loadZone` or `scheduleWarmRekey` covers them with its own far phase. Boot compile 2.8–3.3 s for 10 units.

**Textures during the prepare.** `ZoneSystem.prepare` starts `materials.preload(keep)` and builds with a library
view whose `preload` resolves at once, so the build and its compile run with the placeholder set bound while the
`field` files download; `PreparedZone.textures` is that load and `adoptPrepared` awaits it before its phase 1.
Binding re-points texture nodes (`bindSet`), so the programs are the same: the pipeline log shows no zone-material
pipeline created after adoption. The boot zone goes through the same prepare (`beforeWarmUp`), so its build now
overlaps the download: boot prepare built at 12.1 s from navigation (was 16.5–19.8 s), first frame 23.9 s under the same
load (was 28.9–33.0 s with `deferWarmUp` alone). The critical path is now the zone's near compile, about 15
pipelines at 2–4 s each, four at a time.

**The prepare trigger** (`packages/client/src/scene/handoverPrepare.ts`, World3D `prepareNearEdge`). Every 15
fixed steps the velocity comes from the pose change; a link qualifies when the player is within 48 m of its edge line
(was: of its edge point) or reaches it within 9 s at the closing speed. Soonest ETA wins; the prepared zone stays while
it qualifies unless the player closes on another edge and not on its own. Bike (10.5 m/s): 94.5 m, 9 s, against a
3–4 s prepare measured on an idle machine. Test: `packages/client/test/handover-prepare.test.ts` (6).
`handover-hitch.spec.ts` adds two bike approaches: `HarnessWorld.handover(to, { approachMs })` starts the prepare
without awaiting it, ticks frames for the ride's duration (48 m: 4.6 s; speed-scaled: 9 s), then crosses, and records
the prepare's frames and whether it finished. On the reference GPU the speed-scaled one asserts a finished prepare, a
first frame within 250 ms and no frame over 33 ms. Measured here only under 100 % CPU (every frame over 33 ms, 5 fps):
preloaded 180 ms, cold 5.7 s, bike 48 m 2.9 s, bike 95 m 3.4 s with the prepare unfinished (one 8 ms slice a frame).

**three internals guard** (`packages/render/test/three-internals.test.ts`). `ScatterMesh` relies on (1) the
render-object cache key adding `object.uuid` only for `isInstancedMesh` or `count > 1`, so every scatter draw of a
material and layout shares one node build, and (2) `NodeMaterial.setupVertex` calling `this.setupPosition(builder)`
with `builder.geometry` set, where the scatter patch reads its instance attributes. The test pins `REVISION` to 186
with a message listing what to re-check, computes real cache keys (two scatter meshes equal, two InstancedMesh
different, tinted vs untinted different), and builds real WGSL in node (a stub canvas): the scatter vertex shader
reads `ewaInstM0..3` into a `mat4x4<f32>`, a plain mesh does not, two scatter builds are identical. Disabling the
`setupPosition` patch makes it fail.

**Left.** Duplicate pipelines in the near compile: rock_a and rock_b differ by `ewaDetail`, and cobble, grove bark and
grove leaf compile once for the terrain or mesh layout and again for scatter. A re-measure of both items on an idle
machine. If a bike still beats the prepare there, grow the slice budget when the ETA is short.

# M3 audit answered: grass blades, weighted DOF, housed lights, camera-side cover (2026-12-10)

The render half of closing `.design/audits/M3-render-audit.md` (R.5) and the open M2 findings. SPEC: CHANGELOG
2026-12-10 "the M3 render audit's fix list". Shots: `.screenshots/audit/M3/<zone>/` (re-shot 2026-12-10).

- **Set-piece lights sit in their housings** (M3-all-6). `galvan_span`'s lightning / insulator glass, the siege
  trebuchet's coal glow and the umbral dome's lens were lathed at the set-piece origin, 5 to 15 m from the
  `SET_PIECE_LIGHTS` points. Each now takes `trs(l.x, 0, l.z)` at its light; the umbral lens is the emissive
  `lightning_glass` (was `mist_glass`, which does not glow). `zone-dump.test.ts` "every set-piece light sits in its
  glowing housing" (housing distance <= 0.6 m) failed at 10.2 m on the old storm.ts and passes on all three zones.
- **Grass blades** (M2-sprite-edge-2, M2-link-east-5, M3-all-4, the green X tufts of M3-all-3). `nature.ts`
  `buildTallGrass` / `buildGroundTuft` build clumps of tapered two-sided blade strips (2 to 3 quads and a tip
  triangle, a 5 mm reversed twin, normals bent up), each cut from one of the `tall_grass` texture's painted blade
  columns (`BLADE_V`, `BLADE_U`), roots in a disc, yaw on the golden angle. `GRASS_SHAPES[biome]` sets height, blade
  counts per tier, width, splay, bend and comb: salt is tall sparse dune grass, storm dense sedge, cinder and marrow
  short stubble, sky low frosted tufts. Tiers: tall grass lod0 = blades x 3 segments (>= 60 tris), lod1 fewer x 2,
  lod2 two crossed cards; tufts lod0 short blades x 2, lod1 half x 1, lod2 two cards leaning back. Same material, same
  wind / push (`uv().y`). `grass-blades.test.ts` (14).
- **Weighted DOF gather** (render Part 4 Open 6, Phase E3 "DOF speckle: deferred"). `post/dof.ts`
  `WeightedDepthOfFieldNode extends DepthOfFieldNode` keeps three's passes and replaces two fragment nodes after
  `super.setup`: blur64 weights each tap by its own CoC (floor `TAP_FLOOR` 0.02) and by `1 / (1 + luma)` (Karis),
  normalised by the weight sum with the centre tap included; blur16 is a 17-tap mean, not the max that grew one hot
  texel into a hard cluster. Hot / dim tap weight ratio 20 -> 4.8 (`grass-blades.test.ts` "DOF tap weight"). No new
  render target or pass.
- **bokehScale 7 px** (M2-spawn-noon-10, recommendation R3): the Pillar 1 prop's CoC 2.85 -> 3.33 px at `pr 1`
  (`camera-constants.test.ts`).
- **The camera side of the ring is cleared** (celestial_spire: golden tall grass on the camera side buried the near
  battler). `battleStage.ts` `STAGE.camSideM / camSideInnerM / camSideOuterM` 7.0 / 4.6 / 6.2: the main arena's last
  stage slot is a disc 7 m from the ring centre toward the battle camera (diorama yaw + `BATTLE_YAW_OFFSET`), ground
  and small cover. `STAGE_COVER_SLOTS` 8 -> 9, `SCATTER_MASK_SLOTS` 24 -> 25 (16 creature slots kept).
  `ground-cover.test.ts`: grass 7 and 9.5 m toward the camera hidden, the far side kept.
- **The type rim lifts toward white** (M2-sprite-edge-4): `mix(typeColor, 1, BILLBOARD.rimLift 0.4)`, so a Grass rim
  shows on a green creature (also helps the dark battler on a dark floor, M3-story-3, and the pale one on snow, R-all-4).
- **Dump rows name their object** (M2-spawn-noon-7): `geometries[].name` (mesh name, else geometry name, else the
  scatter kind) and `materialUuid`; asset-audit's parser reads both as optional. All 485 Mirevale rows are named.
- **Unresolved passes** (M2-spawn-noon-12): `computePassMs(..., sigmaMs)` returns null for a pass whose `T_without`
  exceeds `T_all + 2 sigma` (the harness passes the frame-time sigma) instead of clamping it to 0.

Measured (Intel Gen-12 iGPU, headless Chrome, other sessions' Chromes running):
- `harness:budget -- --zone galvan_route --set M3 --width 2560 --height 1440` (counts only): textures **886 MB** in
  every row (cap 734 MB; 652 MB at 1440 x 900 on 2026-10-06), so M2-battle-10's prediction holds: galvan exceeds the
  texture cap at the reference resolution. R5 (RGBA8 normal / velocity attachments) is not applied; open.
- Programs: the same run reads 127 at boot and 132 to 134 in the shots (cap 128). This predates this work: the
  pre-change scratch shots read 126 to 144 (galvan), 133 to 144 (forgewall), and the re-shot sidecars carry the
  per-zone peaks. On 2026-10-06 galvan read 107 to 109. This pass adds 1. Open, for whoever owns the program budget.

## Per-frame garbage (2026-12-10, performance round; not in the SPEC)

Goal: less main-thread CPU and, above all, less per-frame garbage (minor GCs were stuttering the frame) without changing
a pixel. Measured in the sandbox (`?zone=siege_route&demo=lineup` and `?zone=mirevale&demo=people`, the new `&ts=0`:
no GPU timestamps, as the client plays), vite dev server serving three's `build/three.webgpu.js` (pre-bundled,
unminified: the client's production code before minification), headless Chrome 158, Apple M2 Max, 1440 × 900, 60 fps;
the machine was shared with other sessions (load average 12–15), so CPU numbers are noisy and the interleaved A/B is
the fair one.

| | siege_route lineup: before → after | mirevale people (27 actors): before → after |
|---|---|---|
| allocation, sampling heap profile (MB/s) | 17.2 → 6.7 | 25.5 → 10.5 |
| JS heap growth between GCs (MB/s) | 17.6 → 7.0 | 25.5 → 11.0 |
| render-object re-keys (`RenderObjects.get` version mismatch, /s) | 564 → 0 | 1 001 → 0 |
| main thread `frameSteps` in the CPU profile (ms/s) | 269 → 188 | 384 → 305 |
| interleaved A/B, same page, 1 s slices for 40 s: `frame()` ms mean / p99 | 4.14 / 6.3 → 3.37 / 5.0 | 6.42 / 9.9 → 5.96 / 9.1 |
| … minor GCs per 20 s | 17 → 3 | 91 → 45 |
| render calls per frame, draw calls, programs | unchanged (30; equal draws; equal programs) | unchanged |

Pixels: a same-page A/B with each change switched back to three's stock path at runtime (performance.now frozen, dt 0,
TRAA and grain off so frames are deterministic: ON vs ON differs by 0 pixels) gave **0 differing pixels** in siege_route
(walkers, static shadows), mirevale people (24 looks + creature cards), mirevale lineup at night (the looped lamps) and
the battle demo; the same draw and shadow-draw counts; switching adds no node build and no program (the stock path's
own render objects, +19–24, find the same builds by key). With TRAA on, ON vs OFF differs only by TRAA's own
frame-to-frame noise (mean |Δ| 1.08 vs 1.15 for ON vs ON).

### 1. The shadow pass's alpha twin (`lighting/sunShadow.ts`, supersedes the C20 note's renderOrder band for this purpose)

- three 0.186 renders a shadow map with one override material per light and copies each caster's `alphaTest` onto it
  (`Renderer.renderObject`); a crossing of 0 bumps `version`, and every render object whose stored version differs then
  recomputes its whole key (`getMaterialCacheKey`: a long string over every material property, `customProgramCacheKey`'s
  node walk, `getGeometryCacheKey`; `getDynamicCacheKey`; the backend's pipeline key). The renderOrder band (C20) only
  limits how often a list flips within a frame: any pass holding both classes flips at least twice a frame, so the
  version changes between frames and EVERY caster re-keys every frame. The actor map holds solid actor bodies and
  alpha-tested creature models / cards, so all of it re-keyed every frame (60 / s per caster), and every static-map
  caster re-keyed on each static render (~6 MB/s of garbage, the biggest single source).
- `MapShadowNode` (both maps) now wraps three's shadow render-object function: a caster with `material.alphaTest > 0`
  is drawn with `scene.overrideMaterial` swapped to a twin override (restored right after), solid casters with three's
  own. Neither override's `alphaTest` crosses 0 again, so no render object re-keys.
- Output-identical: the twin is built exactly as `ShadowBaseNode`'s `_getShadowMaterial` builds three's override (same
  properties in the same insertion order, the SAME default `colorNode` instance), and three copies the same per-caster
  state onto whichever override is in `scene.overrideMaterial`, so each caster's material cache key, node build, program
  and pipeline are the ones it had. `test/frame-garbage.test.ts` runs three's real `Renderer.renderObject` /
  `_getShadowNodes` over interleaved solid / card / two-sided / wind / transparent casters and compares every caster's
  `getMaterialCacheKey` (three's source) with the single-override path; it also asserts the versions stay put.
- The twin is disposed with its map (`MapShadowNode.dispose`). The draw wrapper takes explicit arguments (the old
  `skipDynamic`'s rest parameter allocated per draw).
- The billboard renderOrder band (SPEC §10.4 "drawn in a renderOrder ≥ 1 band so the shadow pass's shared override
  material does not flip") and the zone split's card band are harmless and kept, but no longer what prevents re-keying.

### 2. The forced lights key (`lighting/layout.ts`)

- three's `NodeManager.getCacheKey(scene, lightsNode)` runs once per render call id (~30 a frame) and calls
  `lightsNode.getCacheKey(true)`: a forced walk of the whole lights subtree (`Node._getChildren`:
  `Object.getOwnPropertyNames`, `Object.getPrototypeOf`, a `Set`, arrays and `{ property, childNode }` records; the local
  loop's 160-row uniform array is scanned each time), ~4 MB/s.
- `LayoutLightsNode.getCacheKey(true)` (and `PlainLightsNode`, the new light-less root for quad / mesh renders) returns
  the last forced key while `customCacheKey()` and the node's `version` are unchanged, else runs three's own forced
  path. The forced key is `hash(children, customCacheKey())`; the children are three's PropertyNode singletons and the
  loop's uniform nodes, node-valued properties set once in constructors (the memo fields are `_`-prefixed, which
  `_getChildren` skips). Non-forced calls and calls inside another walk (`ignores`) are three's path untouched.
- `customCacheKey()` streams the same FNV-1a steps instead of building an array (same number: tested against the old
  array version); `setLights` (three calls it once per render call) refills one array in place instead of `filter`.
- Checked live: 384 forced calls per A/B run compared against three's stock forced key, 0 mismatches.

### 3. `RenderObject.getDynamicCacheKey` without rest arrays (`renderObjectKeys.ts`, installed in the renderer)

- three evaluates `renderObject.needsUpdate` for every draw, i.e. `getDynamicCacheKey()`, which calls the node utility
  `hash(...params)` 2–3 times (rest arrays; 0.5–0.9 MB/s). `dynamicCacheKey` is that method line for line with
  `NodeUtils.hashArray` over reused arrays (`hash(...p)` is `cyrb53(p)` = `hashArray(p)`).
- Installed per render object (own property) by a wrapper around this renderer's `RenderObjects.createRenderObject`,
  only when `REVISION === DYNAMIC_KEY_REVISION` ('186'); never on three's prototype. Tested against three's source for
  every branch (40 cases incl. 53-bit node keys); checked live over every render object (780 / 1 227, 0 mismatches).

### three 0.186 internals these rely on (re-check on a three upgrade)

- `Renderer.renderObject`: the override copy list (`alphaTest`, `alphaMap`, displacement, `transparent`, shadow `side`,
  `_getShadowNodes` colour / depth / position) and that it reads `scene.overrideMaterial` per call; `Material.alphaTest`
  bumping `version` on a 0 crossing; `RenderObjects.get`'s `version !== material.version` re-key.
- `ShadowBaseNode._getShadowMaterial`'s construction (the twin mirrors it; `frame-garbage.test.ts` compares keys).
- `ShadowNode.updateShadow` setting `scene.overrideMaterial` and the render-object function before `renderShadow`.
- `NodeManager.getCacheKey` calling `lightsNode.getCacheKey(true)`; `Node.getCacheKey`'s forced recursion.
- `RenderObject.getDynamicCacheKey`'s body and `RenderObjects.createRenderObject` returning the object
  (`DYNAMIC_KEY_REVISION` disables it on any other revision; the test fails on a new REVISION as the reminder).

### What is left (three internals, not changed)

After the changes (siege_route lineup, MB/s): `Bindings._update` 1.1 (a `cacheKey += texture.id + ','` string per
sampled texture per updated bind group, every draw), `AnimationAction._update` / `Interpolant.evaluate` 0.6 (1.6 with
27 actors; three core, reached from `actors.ts` / `creatureRig.ts` mixer updates: this is the client's "`_update`
under World3D update"), `RenderContexts.get` 0.5 (a template-string key per render call), `WebGPUBackend.beginRender` /
`_getRenderPassDescriptor` 0.6, `UniformsGroup` update ranges 0.4, `painterSortStable` / `Array.sort` 0.2–0.5,
`updateSampler`, `updateTimeStampUID`, `_draw` 0.2 each. Render-owned code allocates < 0.4 MB/s in total (heap numbers
in particles, fish, HUD layout, day cycle). Fixing the rest means replacing three methods wholesale (a pnpm patch or
copied methods); not done.

Render calls per frame stay 30 with the full graph: scene pass, actor shadow map (static map ~once a second), DOF
(CoC, CoC blur and its 2 Gaussian passes, Blur64 near / far, Blur16 near / far, composite), 3 `convertToTexture` RTTs,
TRAA resolve, GTAO, bloom (high pass, 5 × 2 blurs, composite), the output quad, the HUD overlay. Each writes its own
target; none can go without changing the image.

Sandbox: `&ts=0` creates the renderer without `trackTimestamp` (no timestamp resolves or per-pass bookkeeping per frame).

## First sight (2026-12-10, hitch round; not in the SPEC)

Measured on the production client build (`vite build --minify false`, headless Chrome on an M2 Max, the isolated pair 2)
with a per-frame recorder: rAF intervals, three's `WebGPUBackend.createRenderPipeline` / `createProgram` and
`NodeManager.getForRender` builds timed per call (sync vs async), long-animation-frame script attribution, and CPU
profile samples sliced per long frame. Steady walking was already flat; these are the transitions.

1. **A battler's card material compiled in the frame it first showed.** One `MeshStandardNodeMaterial` per atlas
   (§10.4.5), and three keys node builds by node ids, so every newly bound atlas built its whole node graph
   synchronously the first frame a card drew it: 13–24 ms (a 33–67 ms frame) at a wild battle's start, for every foe
   species not seen yet this session. The pipeline is a cache hit (the same program as the warm-up card). Now
   `BillboardPool` takes `compile` (wired to the host's new `HostContext.precompileObjects`, the zone compile's
   `compileUnit` with H4 facts 1–4 on a detached object): a **battler** (`setModelScope('battle')`) resolves a set only
   once a detached keeper card on its material (the pool's quad geometry, a rig's userData, layers and shadow flags:
   the same build key) has compiled; until then it waits hidden, as for an unbound atlas, and is re-pointed when the
   compile lands. The keeper stays in the pool (`keepers`) until the set's material is disposed, so three keeps the
   build. World cards are not held: compiling at bind time was tried first and made zone crossings worse — the zone's
   atlases (statics, flipbooks) are bound before anything draws them and many are never drawn, and three's async node
   build runs its stages back to back on `scheduler.yield` (see 4), so the compiles landed in the crossing's frames.
   Three wild battles in a row: no build and no pipeline in any battle frame (was one 22–24 ms build per new species).
2. **An accessory's layout compiled on its first wearer.** The shipped accessory GLBs' attribute layouts differ from
   the warm-up accessory's (`warmupMesh`), so the first actor holding a new kind built the non-skinned character
   variant and created its pipeline synchronously (24.8 ms + a sync pipeline, `ewa:accessory:spellbook_closed`, in a
   battle start's crowd). `CharacterPool` takes the same `compile`: an accessory template is worn only after a keeper
   copy on the character material (its geometry, shadow flags, layers) compiled; the body does not wait.
3. **Prepare steps past their slice.** The off-scene prepare runs 8 ms slices and never splits a step, so each long
   step was a 33–50 ms frame while walking towards an edge or just after arriving. Measured in the page
   (`prepareStats`): the longest step 34.6 ms (`obstacles`: every camp trophy built inside it) and 22.5 ms
   (`dressing`). Now: `buildCampSteps` (a yield per trophy object), a yield per skirt / plaza dressing item,
   `jitteredPointSteps` every 256 candidates (was 4 096), the scatter verges and scree as two steps, the digest every
   8 geometries (was 32), and `waterDressingSteps` no longer builds `buildPondBank`'s merged ring — it was disposed
   unused (the stones are re-emitted one by one), 18–45 ms of every pond. The digests of seven zones are unchanged
   (built before / after in node). In the page the Forgewall prepare's longest step went 34.6 → 9.5 ms, slices
   37.1 → 14.8 ms. Left as single steps: one set-piece's geometry (cinder caldera up to ~45 ms in node), a static
   chunk's merge, a pocket's canopy merge (~15–25 ms in node).
4. **Not changed (measured):**
   - *Shadow-pass variants are not pre-compiled* (the H4 note: `ShadowNode.updateBefore` returns while compiling). The
     first frame of every new zone built 7 `… | ShadowMaterial` variants (props LOD chunks, scatter tiers, obstacles;
     3–7 ms each, ~30–43 ms) with 6 sync pipelines and 3 new program pairs, and walking builds more as LOD levels and
     chunks first cast into the static map (`ewa:props:65:c:lod1:c2 | ShadowMaterial` 6.8 ms with a sync pipeline;
     the "126 → 128 programs" frame). A battle start's dressed arena builds 5 (`Mesh` / `ewa:arena-main:curb`, ~15 ms,
     one sync pipeline). The biggest remaining crossing hitch (a 50–67 ms frame); belongs with the shadow code.
   - *Async node builds bunch*: three's `NodeBuilder.buildAsync` yields with `scheduler.yield()` in Chrome, whose
     continuations run ahead of rendering, so 4–7 stages of 5–13 ms ran in one animation frame (50–70 ms frames
     during a zone's background phase after boot / a crossing). Without `scheduler.yield` three yields on rAF (one
     stage per frame). A frame-aligned yield for background runs would need three's builder or a global shim.

## The coat variants retired, shiny stays (2026-12-11)

`SpriteDescriptor.variant`, `VariantKey`, `VARIANT_UNIFORMS` / `VARIANT_KEYS` are gone. `paletteFor(isAlpha, out,
isShiny?, shiny?)` writes the plain values (hue 0, saturation 1, lightness 1) unless a shiny carries its palette, and
`CreatureBillboard.setVariant` became `setLook(isAlpha, isShiny?, shinyPalette?)`. The index exports `paletteFor` as
`spritePaletteFor` (the client's `no-getimagedata.test` walks plain / alpha / shiny with it). HUD party entries lost
their `variantKey`; the band is always the neutral line.

## Signature moves in 3D (2026-12-13)

User request: the signature moves were a flat SVG layer over the canvas; all sixteen move into the arena as real 3D
effects (Vespera's Fourfold Halo first, then the other fifteen).
- `stage/signature.ts` `SignatureSystem` (owned by `Stage` as `signatures`): an effect per signature, built at
  construction and hidden. Each effect is its own file under `stage/signatures/` (a `SigEffect`: `begin` places it
  once, `frame(t, prev)` poses it at clock `t`, a beat at x fires when `prev < x <= t`), registered in
  `signatures/index.ts`; `stage/signatureKit.ts` holds what they share, `signatures/parts.ts` the shared pieces (a
  gauntleted fist, a jagged bolt, growing rings). The kit: unit tori, discs, spheres, a gem, boxes, capsules, beams,
  rods, cones, planes, and two
  materials (`ewa:signature-glow`: additive, fresnel-shaded, `overlayMrt(true)`; `ewa:signature-solid`: opaque, unlit,
  fresnel rim) that read each mesh's colour and alpha through `userData`, so a signature adds no program mid-battle
  (C13) and no punctual light. Both are in the warm-up frame (`warmupObjects`, `ewaCompileDeferred`). Particles go
  through the pooled `VfxSystem.spawnRecipe` (one phase per beat: the 8 emitters are shared with the move's own VFX).
- Deviation (no §10.7.5 change; `BattleStage` in contracts.ts is untouched): `Stage.signature(fx, from, to, { skipMs,
  clock })` / `stopSignature()`, called through `part3Of(r).stage`. It returns false when `fx` has no 3D effect
  (`SIGNATURE_3D_IDS`, all seventeen today) or a battler is missing; the client then keeps its SVG layer. The clock is the client's
  cinematic clock (the timeline's ms since the `start` frame plus the skipped band), so the beats land on the damage
  frames however slowly the world steps; without one the system counts scaled frame time (the sandbox). It ends at the
  effect's total, on `stopSignature`, `syncFrom`, `undress`, `dress` and `dispose`.
- The world dims itself while a signature plays (post exposure × 0.62, vignette up to 0.5; in 200 ms from the play,
  out over 400 ms ending 100 ms before the total; the saved values are restored exactly), because the client's DOM dim
  would darken the 3D effect with the scene.
- Placement is fixed at the play: both battlers' feet / height / width and the camera's frame. The effect scales with
  the target, at least 1.4 m, so a small target still carries a readable effect in the wide shot. A few effects build
  their own geometry (the crescent blade, the rift's lens, hex wards, shards, flame tongues) and free it in `dispose`;
  none adds a material.
- Fourfold Halo (`halo`, clock 3200 ms, blows 1760 / 1980 / 2200 / 2420): a gold-rimmed gem on the brow and psychic
  rings off it (1100), four gold halos at the target's corners, two behind it and two in front, facing it (1150 to
  1360), a gold ray to the target (1560), a violet gauntleted fist (box, four finger capsules, thumb, gold cuff, a
  glowing forearm) through each halo in turn, drawing back and striking, a shock ring and a burst per blow, then a gold
  and violet sphere, two shockwaves, a ground ring and sparks; the halos close by 2720.
- The other fifteen follow their client `sigfx/*.module.css` beats ms for ms (each file's header lists them): Hollow
  Crescent (a black crescent blade, 1780), Vendetta Volley (eight tracer rounds from both cannons, 1940, a skull mark),
  Chainbreaker (shackles burst, a fist of force through a hex ward, 1840), Sunbreaker Barrage (a sun behind it, six
  fists, a solar disc that cracks and breaks, 2000 / 2240), Foxfire Voltage (nine wisps, arcs, a cage of lightning,
  1940), Kamehameha (a ki sphere, a beam, 2100), Cosmic Miracle (a constellation thrown up and falling as shooting
  stars, a nova, motes back to a healing glow, 2000), Stellar Devour (a black hole with an accretion disc that flies
  over and swallows, 1940, pops at 2440), Bankai Sever (gone since 2027-01-01, see Getsuga; a pillar of black flame tongues, a flash-step, a cross cut that
  splits open, 1740 / 1765), Rift Collapse (cracks, a jagged black lens that tears open and slams shut, 1900), Soulchain
  (four rings drop round the target, four chains snap taut on them, 1960), Crimson Lotus Prison (a sky flower, an ice
  dragon, a lotus that closes and shatters, 1900 / 2320), Cosmic Convergence (four element orbs fuse into a sphere,
  1900), Demon Lord's Descent (smoke, a clover sigil, a crimson pillar, a dark figure dropping, an X cut, 2040 / 2070),
  Thermal Shock (fire and ice cores, a helix, a split blast, 2100). What a flat layer could do and a scene cannot: the
  "screen darkens round the target" beats rely on the shared dim; an additive glow cannot darken, so dark pieces (the
  crescent's wound, the rift's void, smoke, the black hole's core) are solid.
- Sparking Grace (`grace`, voltaura, clock 2800 ms, impact 1760; added 2026-12-27 with voltaura's return, after its old SVG beats):
  a pink band with a gold thread and a jagged white core pirouettes up round the attacker (1100 to 1450) and unwinds from the
  feet, two braided ribbons run to the target (1520 to 1760), a flower of lightning opens there (eight outer petals, eight
  inner), a glint, fairy sparkles; gone by 2670. Its strands are whole geometries shown a stretch at a time through the draw
  range, so a ribbon is one mesh and not a row of beams.
- Sandbox: `?demo=battle&mine=snapling&foe=vespera&sig=halo` (any fx id with its owner as `foe`) plays it every 4 s (`&sigSide=1` from the far side,
  `&sigAuto=0` waits); `part3.signature(fx, side, atMs?, cue?)` holds it at `atMs`, `part3.sigSeek(ms)` moves it.
- Test: `test/signature.test.ts` (the halo's and the grace's beats in detail; every one of the seventeen plays, draws in the arena, fires
  its particles, stays finite and near the fight, ends at its total and leaves lights, materials and exposure as they
  were).

## Giant raid stage (2026-12-14, spec §10.7.4 "Giant raids")

- Why: the user asked for Dynamax-style raids where the boss is really giant and 3D, with four trainers fighting it
  together. The stock battle shot (12 to 22 m, −28°, 28° lens) cannot hold anything taller than ~5 m above the panel.
- `camera/battle.ts`: `solveFraming` now takes a shot geometry (pitch, near / far feet along the axis, distance range,
  and whether the feet win when nothing fits); `battleFraming` and `arenaFraming` pass the stock one, so their numbers
  are unchanged (the T2 and arena tests are the gate). `giantFraming` passes the giant one; `shotAlong` gives the rig's
  band check the same offsets. `giantSlot` places the near row (seat order `[1, 0, 2, 3]`: the player's own creature
  centre-left) and the boss.
- The near row first stood 3 m out (on the ring). In the sandbox at 1440 x 900 the camera settles ~18 m out for a 9 m
  giant, and 0.4 to 1 m creatures were specks; at 5 m (off the ring, toward the camera) mid-size creatures read well
  and the giant still fits. The ring stays as the arena's floor marker between the row and the giant.
- Gigantify is a size ease plus a rim colour, not a new aura kind: the aura shader packs its three kinds into one
  material, and a fourth would mean new branches in it. A Majin / Tenjin aura keeps writing its own rim over the giant
  one (the gimmicks never combine in one battle: core allows one per side).
- Not done here: per-cue VFX scaling to a giant target (the type effects travel to its feet and read fine at 9 to
  15 m in the sandbox), and a `giantWide` CameraWork (the boss's turn uses the stock `wide` cue). The boss's world HP
  bar is the client's call (it passes no bar for the boss in a giant raid).
- Tests: `battle-framing.test.ts` "Giant raid framing" (the boss height clamp, the row and the boss positions, a
  fitting giant framed whole above the panel, a 60 m one cut with the near feet kept, the lens back to 28° after),
  `doubles.test.ts` "Giant raid stage" (positions, boss size, culling flags, the grow and shrink, undress resets).

## Shadow variants compiled ahead (2026-12-19, performance round wave 2; not in the SPEC)

The last large hitch of the smoothness round (`.design/perf/NEXT.md` item 1): a shadow render object is the object x the
shadow override material x the shadow map's render context, and three only creates it on the first real shadow render,
so a zone's first frame, a LOD chunk first casting while walking and a dressed arena built shadow-pass node graphs
synchronously (3 to 7 ms each, several per frame).

- **Zone units and persistent objects** (`renderer.ts` `compileShadowUnit` / `compileShadowPass`, `lighting/sunShadow.ts`
  `freezeShadowOverride`, `MapShadowNode.compileTarget`): after a unit's scene-pass compile and before it is ungated,
  each map it casts into compiles its shadow pass through three's own `compileAsync` with the map's camera, target, no
  MRT and the render context at the depth three renders that pass at. The per-caster override state three writes onto
  the shared override is frozen into a stand-in material whose cache keys equal the real draw's
  (`test/shadow-compile.test.ts` checks the keys with three's code), so the node build and pipeline are cached when the
  real draw comes. Stand-ins live with their zone's compile run (released on dispose / drop) or their caster's material.
  A compile mode (`enterMode` / `leaveMode`) keeps scene-pass and shadow-pass builds from running at the same time,
  because node builds read the renderer's target + MRT frames after their prologue.
- **Models that arrive after the zone compile** were the sync builds left once that worked: rigged creature bodies
  (`BillboardPool.compileModelKeeper`: a keeper clone per body id compiles before any creature wears it; the card shows
  meanwhile, as while the GLB loads), NPC set pieces (`NpcModelStage` takes `compile`, adds a model once compiled),
  character body shapes (`CharacterPool.request`: a shape's first instance compiles, then waits in the free pool) and
  the ambient motes and fish shadows (instanced / counted draws key on their own object, so they joined
  `PART3_SUBSYSTEMS.persistent` and compile with the arena).
- **Measured** in the render sandbox over CDP (a `getForRender` hook counting node builds that miss the cache; the
  sandbox now calls `window.__ewaEarly(renderer)` right after `createRenderer` for such hooks): synchronous builds
  during load + a walk across the zone: mire_route 10 (4 shadow) -> 0; mirevale, cinderhold, saltmourn, ascent_route,
  the_rift 0; `?demo=battle` 2 -> 0. Left: `?demo=people`'s world sprite cards build on first sight (6, 3 shadow) on
  purpose, as the hitch round decided (world cards are not held; with 3D bodies on they only show while a body loads).
- **Cost**: programs after load on mire_route 141 -> 148 (shadow variants of LOD tiers and casters compiled though
  this view never drew them). Both are over the 128 cap already (HANDOFF open item 3).
- **Not proven pixel-identical**: the sandbox's frames are not deterministic under a frozen clock (900k of 972k pixels
  differ between two frozen shots of the same page), and building the same-page stock-path switch of the garbage round
  for compile timing was not worth it: stand-ins are never drawn and the real objects compile exactly as their first
  frame would have built them. Screenshots look unchanged.
- **Dropped: frame-sliced background compiles** (NEXT.md item 2, the WIP `compileYield.ts` shim on `scheduler.yield`).
  On this machine (Intel gen-12 iGPU, headless) it made mire_route's background compile 70 % longer (3.1 s -> 5.5 s)
  and did not cut long frames (frames over 50 ms during it: 2 to 3 without, 4 to 8 with). Removed, not shipped.

## A wild zone's regions (2026-12-19, SPEC §10.5.12)

`ZoneSpec.regions`: per-triangle region ground (buffers shared per surface), per-body water (lava / bog / sea / the
region's pond), and one scatter pass per region over its box with a mask (`ScatterScope`; content's solids match). The
768 m field builds whole (3.5 s CPU in node) behind the travel overlay; no streaming was needed because the diorama
camera sees as many chunks as on a route (70 to 120 draws measured in the sandbox).

## Region looks (2026-12-20, SPEC §10.5.12)

Lanternwood (`fungal`), Prism Canyon (`crystal`) and the Skywell (`cloud`) draw their own looks over their biomes
(`zone/generators/looks.ts`, `zone/cloudSea.ts`, `worldfx/regionAir.ts`). Decisions and limits:
- **No new biome, no new surface.** A new content `Biome` would ripple into validation, battle stages, interiors and the
  roster rules; a new `SurfaceId` needs a bake, the §10.2.2 table and the 83-row counts. The looks reuse rows the zone
  already binds where it could: Utopia sits at 44 materials of the 48 cap without them and 46 with them (the first cut,
  with `dragon_scale_tile`, `lightning_glass` and `ring_light`, hit 49 and the sandbox's `MaterialBudget` threw).
- **The glow is constant.** Emissive rows glow by day too (as lava and candles do); against the dark vesper palette and
  at dusk and night they read as light. A night-only glow would need a per-look emissive uniform (a material variant).
- **Same points.** Each look's set keeps its base biome's densities and the tree / rock grids are the same calls, so the
  instances stand exactly on content's solids (`region-looks.test.ts` compares the positions with and without the looks).
  Only the kind picked at each point changes. A built tree's far impostor is its own lod2 (leaf cards would be squares).
- **Shadows of open shells**: an open mushroom dome cast only its far rim (the shadow pass draws back faces, and the
  emissive gills cast nothing): the cap has a closed underside of its own surface over the gills.
- **The cloud sea** is opaque, so the scene pass's normal / velocity / mask targets take its own values (a transparent
  carpet would need the overlay MRT and would overwrite them). Billow, normal and crest weight are computed per vertex
  (`varying`), three noise octaves, three evaluations for the normal; 2 m grid over the low cells of the Skywell's box.
- **Budget**: programs on Utopia's sandbox 132 without the looks, 133 to 138 with them depending on the view (the cloud
  sea's program, the mushroom and crystal kinds' instanced variants). The zone was already over the 128 line (HANDOFF open
  item 3), as mire_route is.
- **Sandbox**: `&looks=0` strips the looks for an A/B.

## 2026-12-20 Thrown orbs, the aim and catch camera, carried fliers, the lead's dash

- **Thrown orbs** (`worldfx/thrownOrb.ts`): one `MeshStandardNodeMaterial` (vertex colours times the instance colour,
  a faint emissive so an orb reads at night) and three instanced meshes (coloured top shells, white lower shells with the
  dark band and button, the aim arc's dots). The client poses them each frame (`begin`, `pose`, `dot`, `commit`); the top
  shell hinges open on the band. Under the world effects root (outside the zone's 48-material budget), in
  `warmupObjects`. New bursts: `orbTrail`, `orbFlash`, `capture`, `orbClick`, `catchStars`, `catchRing`, `orbBurst`,
  `aimRing`, `strike`, `windStreak` (`WorldFx.catchFx`).
- **Aim and catch camera** (`camera/rig.ts`): `setShoulder(view)` eases the eye over the followed actor's right shoulder
  looking along the aim (diorama yaw convention), `setWatch(p)` leans the diorama in on a point (the wobbling orb); both
  only in the plain diorama (a battle shot or first person win), applied after the pose and the cue fit. Constants in
  their own `#region constants` block.
- **Followers**: `setCarryLift(owner, m)` lifts a ridden follower with its flying rider; `dashTo(owner, x, z, ms)` runs a
  lead out to a struck roamer and back (out 40 %, a beat, back), its heading along the run.

## Battle catch (2026-12-21, SPEC §20.4.15 "The same catch in battle")

- `stage/battleCatch.ts` (`Stage.catcher`): its own `ThrownOrbs` under the main arena root (the battlers' space), in the
  renderer's warm-up list (instanced draws key on their own object). `Stage.catchOrb(phase, target, o)` drives it:
  `throw` takes the trainer spot of the other side (`trainerSpot`) plus 1.25 m as the hand, strikes in front of the
  creature toward the trainer at about its middle (0.35 to 2.2 m up), rests on the ground under the strike. Each phase
  runs on the stage's scaled clock over the ms it is given and waits at its end for the next one; a later phase arriving
  early (a skipped timeline) jumps to it.
- The creature's card is posed directly (`setPosition` / `setSizeMul` / `setGlow` / `setRimColor` / `setShown`), as
  `SpawnViews.setCapture` does in the world; `setPose` is ignored while the catch holds it. A catch leaves it hidden
  (`held`) until `syncFrom`, a new creature at that place, `undress` or `dispose` releases it; a break-out restores it
  (layout, Gigantify rim or type rim, idle pose).
- `catchOrb('throw', ..., { orb })` takes the content orb id: the orb's own design, its gem colour for the light.
- The orb's effects are the existing `orb_throw` / `orb_shake` / `orb_catch` / `orb_break` recipes, spawned at the orb
  with zero-height anchors (an anchor of height 0 puts a fractional phase height exactly on its feet).
- The orb scales with the creature (`BATTLE_CATCH.scale*`: 0.45 + 0.15 per metre of height, 0.55 to 0.9): the overworld
  orb read bigger than a small creature at the battle camera's distance.

## Orb designs (2026-12-21, SPEC §20.4.15 "The orbs' look")

- `worldfx/thrownOrb.ts` replaces the tinted two-shell ball (hemispheres, band, button: it read as a Pokéball) with ten
  designs after the item icons: a pentagon-cut gem (a dodecahedron turned face-front, pressed to 0.72 deep, flat facets
  shaded toward the icons' top-left light, opal hue jitter on mythos / aether) in a torus ring with a dark bezel on both
  faces, plus the orb's trim, all built from three primitives at construction and merged per kind.
- Two materials for every orb (`ewa:orb-ring`, `ewa:orb-gem` with `flatShading`), colour from the vertex `color`,
  emissive `color × (ewaGlow + 0.1)` so lava, runes, stars and wisps glow; no instance colour (the arc dots keep theirs).
  Per kind one instanced ring mesh and one gem mesh (`ORB_SLOTS` each), hidden while unused; `warmupObjects` returns one
  of each (21 objects with the dots).
- `pose(p, orb)` takes the content orb id (unknown: spark). `open` no longer hinges a shell: the gem lifts `0.95 U`
  along the orb's facing and grows 22 %. `ORB_GEM_COLOR` / `orbGemColor` are the gem colours (the client's catch light
  re-exports them as `ORB_COLOR`).
- The sandbox's `?demo=orbs&scale=4` shows all ten in two rows (`part3.orbs.open(v)`, `face(yaw)`, `turn(on)`).

## The 2D flipbooks retire (2026-12-22)

`SpriteFrame.anim`, `AnimAtlasSet`, `bindAnimAtlas`, the billboard's page clock and `setFlipbook` are gone (Part 8 is
history). A card's `rect` changes with its side only; the dissolve's hole scale is the constant 1024 the still cards
always used. Bob, poses, hurt flash, dissolve, auras and the shiny palette are unchanged.

## Staged battle sequences (2026-12-23, SPEC §10.7.5)

- `stage/cinema.ts` (`Stage.cinema`) runs one sequence at a time, `stage/transformation.ts` or `stage/faceoff.ts`, on the
  battle timeline's clock. It saves the post exposure and vignette at the start; `stop()` gives everything back and is
  what every end calls (the total, `stopSignature`, `dress`, `undress`, `syncFrom`, `dispose`). `stage/sendOut.ts`
  (`Stage.sender`) is separate and borrows the catch's `ThrownOrbs`; it draws nothing while a catch is on.
- The camera is `DioramaRig.cine`, written every frame and laid over the finished pose. `k` below 1 swings round `look`
  (a straight lerp would cut through the creature).
- **Gotcha: two materials of one kind share bindings.** Two pieces built by the same class have the same node graph, and
  three then hands the second one the first one's compiled bindings, uniforms included. `cinemaKit.ts` `ownProgram` gives
  each material its own `customProgramCacheKey`. Do the same for any second instance of a uniform-driven piece.
- **Gotcha: bodies in the `cinema` scope.** 2D cards are the battle default, so the `battle` preload loads no body then.
  The `cinema` scope is always on (`setModels` does not take it) and has its own preload run: the client asks for the
  creatures of sides holding a band, and their forms. A body not there in time shows the card.
- `CharacterPool.setAct` must be repeated every frame; `wristOf` reads the pose of the last frame. The band sits on the
  left wrist, the orb arm is the right one.
- Trainer shots are written for a grown trainer (head joint 1.17 m) and scaled by `trainerScale` (a child about 0.84). The
  band's radius is read off the body (`wristRadius`: the left sleeve just above the wrist, from the bind pose, once per
  geometry), so it sits round a wide cuff and on a bare wrist alike.
- The aura of the form is held dark (`AuraSystem.hold`) from the start of the sequence to the burst.
- No blue in the Majin palette: bloom and the tone map lift it to pink (as in `aura.ts`).
- Sandbox: `?demo=battle` stands two trainers at their slots (`&own=`, `&rival=` looks, `&trainers=0` for none);
  `__ewaSandbox.part3.transform(side, kind, form?, at?)`, `faceoff(at?)`, `send(side)`, `cineSeek(ms)`. Seek forward only:
  a beat fires when it is passed.

## The sculpted people (2026-12-23, SPEC §10.7.6, §10.7.7)

The KayKit characters of Part 6 are replaced by sculpted models of our own, in the same hand as the creatures. The asset
side is `tools/creature-models` (README "The people (`--trainers`)", SCULPTING.md "People"); render draws what
`src/people.mjs` packs into `public/people/`.

| File | What |
|---|---|
| `stage/looks.ts` | `people.json` mirror (`parseCharacterSet`: a model or look with a missing part is left out), `resolveLook` (variant, base look, hash pick), `CharacterSource` and the browser `createPeopleSource` (GLTFLoader + MeshoptDecoder; no KTX2) |
| `stage/characterMaterial.ts` | the one `'character'` material: painted vertex colour, the glow mask in its alpha, floor and rim |
| `stage/actors.ts` | `CharacterPool`: clones, LOD, gait, looking round, emotes, poses, held tools, mounts, decals, shadow casters |
| `stage/mounts.ts` | `BIKE.sizeK`, `BIKE.hipAboveM` |
| `stage/wiring.ts` | `createPeopleSource({ baseUrl: peopleUrl })`; `RendererOptions.peopleUrl` (default `/people/`) replaces `modelsUrl` |
| `sandbox/part3.ts` | `?demo=people` shows every look of `people.json` |

Decisions:

- **Everything a person has is in their model.** No atlas tile per actor, no accessory parented to a hand: a look id is one
  GLB, and a coloured version is a GLB of its own. That costs bytes (75 files, 16.4 MB; one person 202 to 251 KB) and
  saves the second draw, the second material layout and the slot rotations.
- **One program for everybody.** The bone count is part of a skinned material's shader (`evenSkeleton`, as for the creature
  rigs): each skeleton is filled up to `RIG.bones` = 48 with its root bone. The people have 28 to 40 joints. Before this a
  newcomer with a count of their own took 4 to 7 s to appear in the running game. Now the first person of a vertex layout
  compiles (`layoutOf`; every body, scene and shadow pass, `ActorPoolOptions.compile`) and everybody after them finds
  that build. A model with another attribute format or stride would be a second layout and wait again: keep `people.mjs`
  the only writer.
- **Three bodies, one skeleton.** The lighter bodies are index lists over the same vertices, so they skin alike and nothing
  but the index is uploaded twice. `SkeletonUtils.clone` gives each body a skeleton of its own over the same bones; the
  pool binds all of them to the first. `pickLod` switches at 9 and 26 m with 8 % of slack on both sides
  (`CHARACTER.lodM`, `lodHysteresis`) and hands the shadow flag over to the body on show.
- **Gait in body heights.** The manifest gives the planted toe's speed per person as body heights per second, so the clip's
  natural speed is `gait × heightM`: walk 0.27 (the archivist) to 0.93 m/s, run 1.79 to 2.89 m/s. The protocol's 4.2 and
  7 m/s stay inside `runScaleMax` 4 for everyone.
- **Poses are taken off again.** The pool's poses (riding, surfing, the emote wheel, the staged acts) turn joints after the
  mixer. The mixer does not write a value that did not change, nor a joint no clip moves, so the next frame's pose would
  start from the last one and add up. Each instance keeps the rotations the clips left for the joints in `POSED`
  (`clean`) and puts them back before `mixer.update` whenever a pose went on top (`dirty`).
- **Held tools** hang on joints named `prop_…` (today only the starcounter's staff). They shrink to nothing while riding,
  surfing, sitting on a creature, in a staged act or in a posed emote other than the bow, and come back after it.
- **Looking round.** `idle_look` blends in every 7 to 16 s (`lookEveryS`, seeded by the actor's id and how often they have
  looked) while standing with nothing else to do; walking, an emote or an act ends it.
- **Emotes.** The wave is a clip now, each person's own. Of the spine's six only sad is still procedural (nobody has a
  downcast clip). `throw` ships in every model but nothing plays it yet: the staged orb throw is the pool's own act.
- **The bicycle** is drawn at `BIKE.sizeK` 1.28; the lengths in `BIKE` stay as modelled and are scaled where they are used.
  The rider's root goes to the saddle minus their own hip height (`hipRestY`), so a child sits as well as a grown-up.
- **Glow** is the creature models' rule: emissive = albedo × mask × 1.35 (lanterns, forge vents, orb gems).

- **The crowd** at a battle (`spectator_<seed>_<n>`) is six different characters, always in a coloured version, so the
  people the story knows never stand among the onlookers and nobody watches next to their twin (`resolveLook`).
- **First person**: the eye went from 1.2 to 1.4 m above the feet (`FP_EYE_HEIGHT_M`), where the new faces are.
- **The warm-up figure** has exactly the vertex layout of the shipped GLBs (a test compares them), so its program serves
  every person: the whole cast stands within half a second of the first frame (ten people in Ewa Utopia).

Tests: `actors.test.ts` (26). Content decides who wears which version (`personLook`, content notes "Who wears which face").

## The zone at eye level (2026-12-23, SPEC §10.7.11)

Cutscenes film from 1.6 m up. What the high camera never showed is fixed at its source, so play gains by it too.

- **Tiers name their own surfaces.** `propGeo` numbers the groups of all three tiers by one list (`sharedSlots`: lod0's
  surfaces first, then what only a lower tier has). Before, a tier without lod0's glass shifted every later number: a
  glowing city wall, windows as shutters. No zone binds a material more than it did.
- **Far trees** (`farForm`): crossed leaf cards only for leafy crowns. Leafless trees, conifers and a look's own trees keep
  their lod2; a pine's lod2 has three whorls instead of two.
- **Cliff boulders** (`seatOnSlope`): moved into the face along its normal and turned to it (`Instance.up`), as far as
  their open underside stays in the ground. The scatter points and the RNG are untouched; 14 of 12,413 find no seat
  and are left out.
- **Scene mode** (`Renderer.setSceneMode`, `setSceneLens`): LOD scale 3, the foliage radius with it (`foliageRadius`), and
  a focal plane square to the view. `PostUniforms.dofRange` and `dofSharp` are 6 and 1 in play, the constants they
  replace. Under a scene lens people and creatures blur like everything else (`dofSharp` 0). Low has no DOF pass, so
  there the lens does nothing.
- **Harvest drains** (`harvestDrain`, `drainTint`, `drainLight`): deviation from the §10.2.4 block. After the blend to the
  vertex colour 40 % (level 1) or 94 % (level 2) of the colour goes and the grey moves towards an ash tone. Instance
  tints, fog and the visible sky follow. People and creatures keep their colour.
- **Sky** (`lighting/skyDress.ts`): a squeezed, palette-tinted noon, stars, a moon at the moon light's place, the drained
  sky. The environment sky runs the same graph with every strength at 0: one program, and its normalisation gain is the
  same to the last digit before and after.

Tests: `eye-level.test.ts`.

## People who act (2026-12-23, SPEC §10.7.7, §10.7.11)

`CharacterPool` implements `PeopleActing` (`stage/acting.ts`, `stage/face.ts`); the scene stage calls it every frame.

- **One clip file for everybody** (`public/people/acting.json`, `tools/creature-models/src/acting.mjs`): turns of the trunk on
  top of the person's own stance, arms as turns of a reference arm (corrected per body for how it hangs), hips and feet as
  travel in leg lengths, and per arm how much of it is the clip's. The legs are not in it: a two-bone IK plants each foot where
  that person stands. 15 frames a second, read with a cubic through the frames.
- **A clip's pose at `s` depends on `s` alone** (0.2 s in and out). Played with `loop` it repeats its middle, so `sit` stays
  seated. A clip that is cut off fades under the next one; from the ground that takes 0.45 s.
- **Tools.** Clips that leave a hand free spare the one with the `prop_` joint and are mirrored if they need the other;
  `sit kneel crouch bow` put the tool away.
- **What hangs** (measured once per body): cloth falls straight when the trunk leans, an apron goes up with the thighs, a coat's front
  falls beside them, nothing goes through the floor.
- **The face.** The painted mouth is a line, for most people a smile: it cannot frown or open. In a scene it is shrunk away and a
  small skinned mouth takes its place (corners, lips, teeth), laid on that head's own skin and in its lip colour. Same vertex
  layout and bone count as the bodies, so no new program; one draw per actor in a scene. Brows follow the forehead when they move.
- **Undone exactly**: the joints are kept after the mixer and put back before it, position and scale included.
- **Cost**: about 0.08 ms per acting person per frame; an actor outside a scene has one null check.
- **People keep colour and smooth normals at every harvest level** (`characterMaterial.ts`): flat facets broke a close-up.
- **The player listens** (`stage/listening.ts`, 2026-12-24, not in the SPEC): the cast member with `listens` (the client sets it for the
  player) nods as a line ends, shifts their weight in a long one, starts where a scene shocks them, wears the speaker's worry, and keeps
  their eyes on the last speaker through a breath. Worked out once per part from the timeline, so a pure function of the clock; about one
  line in two gets something. A clip, turn or walk of the scene keeps it away before and after; a look or mood of the scene stands
  (`look: null` = listen again). A smile or a stern look is not mirrored: it may be an enemy's. The nod goes on after the look, which
  would straighten the head again; the hips move over planted feet, never the mark.

Tests: `acting.test.ts`, on the shipped bodies; `listening.test.ts`.

## The adventure view (2026-12-24, not in the SPEC; an alternative to §10.7.1's diorama pose)

The diorama looks down at 52°: most of the picture is floor, there is no horizon and no sky, and the houses, trees and sky the
cutscene round made fit for eye level were never seen in play. The adventure view is the same orbit (heading, drag, spring,
zoom stops) at -15° through a 44° lens, aimed 1.7 m over the feet, 6.5 / 9.5 / 14 m away.

- `Renderer.setAdventureView(on)` turns it on: `CameraRig.setAdventure` (pose and lens, eased over 700 ms), the LOD distances
  times 1.5 on top of the preset's, and a blur range of 34 m instead of 6 (`PostStack.setPlayRange`). Uniforms and draw
  choices only, nothing compiles. Off, the pose is the diorama's to the last digit (`camera-adventure.test.ts`).
- Battles, the inspector, first person, the aim and cutscenes keep their own cameras; they blend from it and back to it.
- `tiltBy` (a vertical drag) tilts it between -58° and -7°; `trail` (per frame while walking) swings it round behind the trainer,
  at most 0.75 rad/s, not when they walk toward or away from the lens, and not for 1.6 s after a drag.
- The camera and its line to the trainer stay 0.7 m over the terrain (`ground` in `DioramaRigOptions`): up at once, down slowly.
- The occluder fade cuts nothing under 0.3 m over the followed feet (`OCCLUSION.floorM`): the line to the chest runs so low that a
  town's plaza (a prop surface, not terrain) lay inside the capsule and showed as a white, dithered hole round the player.
- The player's own follower walks beside them (`FollowerPool.setHeel`): behind them is where the lens looks through.

Look at it: sandbox `?zone=<id>&view=adventure[&pitch=-15]`, or `node scripts/shoot.mjs` (one Chrome at a time, queued).

## Photo mode (2026-12-24, not in the SPEC)

`photo/studio.ts` (`createPhotoStudio(renderer, ground)`) lends the client a free camera, a lens, the looks and the taking of a
picture. `begin` remembers what it borrows, `end` writes it back: the staged shot, the vignette, the look, wetness and frost,
the scene mode, the blur pass.

- **Camera** (`photo/camera.ts`): an orbit round a point near the trainer, handed to `rig.cine` (`k` 1, `free`), so the rig goes on
  following underneath and the game's view is there again the frame the shot is let go. The lens stays within 25 m of the trainer
  and 0.25 m over the ground or water; 20 to 75°, roll 45° either way. It does not know houses or crowns: it can stand in one.
- **Blur** is the cutscene lens (`setSceneLens`). Where the graph has no depth of field (the `low` preset, the setting off, reduced
  effects), `PostStack.setLensDof` adds that pass alone on the first blur asked for. Raising the preset instead would change the
  scene pass's MRT and compile every material of the zone again; a lens needs no `mask.y`, so the targets stay.
- **Looks** (`post/look.ts`): six, on the graded picture. Uniforms behind a branch on `amount`, no stage and nothing to compile.
  The picture goes into the `Fn` as an argument: as a closure it hid the whole post graph from `collectOwnedNodes`, and every
  rebuild would have leaked its render targets.
- **Taking it**: `capture` draws and calls `read(canvas)` in one task (a WebGPU canvas is empty once shown). At another size than
  the screen's it draws 16 frames of 0 ms first, because TRAA starts over, and is back at the old size with a frame on it.
  Double size on WebGPU with `medium` or `high` only, at most 3840 px wide and 9.2 MP. Given a size instead of a scale (2026-12-25) it goes through
  `Renderer.resize`, so the aspect, the shadow cascades and the vignette are that picture's, with `photoFov` for the lens, and back again.
- **Trees step aside** (`CineShot.clear`, 2026-12-25): the free lens of photo mode keeps the diorama's fade, which a cutscene's free shot turns off. A tree on the very edge of the lane is
  half there, and shows as a ghost in a still picture.
- `FollowerPool.setPosed` holds a follower in place (facing the camera or not, or left out). `CharacterPool.setHidden(id, true, true)`
  takes the contact shadow away too. `setEmote(id, 0)` during a clip emote lets the clip fade out; it used to drop the action with
  its weight still in the mixer.

Tests: `photo.test.ts`, one in `followers.test.ts`.

## The painted sky, the light of the hours, windows at night (2026-12-24, not in the SPEC; deviates from §10.3.3, §10.3.5, §10.3.6, §10.3.7)

The adventure view shows the horizon, and what stood there was a physical sky that came out of the tone mapper as a grey sheet
by day and as black by night, over a land that never faded into it.

- **The sky is painted** (`lighting/skyPaint.ts` colours, `skyDress.ts` graph, `skyClouds.ts` texture), three's `SkyMesh` is gone.
  Six colours (overhead, middle, horizon, the sun's side, cloud in light, cloud in shade) at nine sun elevations, mornings apart
  from evenings. The keys are written as the colour you SEE: `displayToScene` runs ACES backwards. Zones move the keys by the
  ratio of their palette's sky to Mirevale's (`skyTone`); by night a palette gives its hue only, so no zone's night is darker
  than another's.
- **Clouds** come from one 512² RGBA texture baked at boot (tiling, seeded, histogram-equalised so a threshold is a cover share):
  heaped cloud standing over the horizon, lit from the light's side, and thin high cloud. No mips, sampled at level 0: the azimuth
  has a seam and a derivative there would draw a line.
- **The environment is the same graph and program** with the sun's disc off, a darker floor and most of its colour taken out (`ENV_GREY`, by day nearly all; the hemisphere loses
  `HEMI_GREY` of its own too: a
  fill as blue as the sky turned the shade on snow ultramarine, wood and skin in it black, and a gilt lamp post teal). Its mean light is known, so the measured table, the 16² probe and
  its readback are gone and the level is right in the frame a bake lands.
- **The air** (`fog.ts`, `AERIAL`): a second fog layer past 36 m, at every height, in the horizon's own colour in that direction,
  so the last hills stand as a shade of the sky behind them, warm on the sun's side. The SPEC's ground haze is unchanged. What the
  diorama looks at (under 36 m) takes none of it. Rain and sand thicken it (`WeatherParams.aerialMul`).
- **The day table** (§10.3.5): the moon is a blue key at 0.76 over a fill of 0.40, golden hours are stronger and warmer (1.12 to
  1.15) over a cooler shade (0.86 to 0.90),
  noon is 1.05 over 1.00 with a hemisphere of 0.22, so crowns and trunks have form in the shade. `env` numbers are higher than before because the painted sky's colour carries less red than the grey one did.
- **A zone of near-black ground** drinks the light: `Palette.light` (the cinder zones 1.5, the Eclipse shrine 1.4,
  storm and forge 1.2, vesper 1.15, Mire Route 1.12, the Rift 1.1) multiplies its sun, moon and fill.
  Their night lift was a red veil over everything; it is a faint blue one now.
- **The weather comes in** over about three seconds (`easeWeather`: cloud, sun, fill, haze, tint; the environment re-bakes every 0.06
  of cover), and the rain with it. A zone's own weather is there from its first frame (`setPalette`). It cut before, which nobody
  saw while there was no sky in the picture.
- **Cost** (the user's iGPU at `low`, 1440 × 900, several readings, other work on the GPU): the sky draw is 0 to 1.7 ms where the physical
  one was 2 to 5 ms. Rain is within the noise of a dry frame.
- **Season skies and a zone's shadow** tint the paint (`SkyMoodParams.paintMix`) where they moved Preetham's turbidity.

**Windows at night** (`materials/windows.ts`): a pane carries its house and its own number in whole tiles of uv offset
(`windowCode`); the standard graph reads it in the vertex stage against the shared `timeOfDay` and lights the pane. First light
between about 18:50 and 20:35, last between 21:50 and 02:30, some rooms never, one house in fourteen all night, early risers from
04:20. No light, draw, material or program of its own, nothing compiles when the hour changes; `windowLevel` is the CPU mirror.
Every style's glass answers (`WINDOW_GLOW`, the amber you see at the middle of the pane, deeper toward the frame), a lit pane gives up
most of the light that falls on it (moonlight on it turned the amber pink), its sill takes some of its light, stained glass follows the hours instead of glowing at noon. (A glow in the
open doorway was tried and read as a red slab: a door stays dark.) The Eclipse shrine's void glass and the Rift keep their own light.

**Leaves against the moon** (`materials/moonEdge.ts`): foliage cards, the meadow and the ground keep an eighth of the lights' mirrored part by
night. At a grazing angle a standard material mirrors its light whole, and a low moon behind a bush frosted it white. The lighting model is
wrapped for it: three 0.186 gives `BRDF_GGX` a fixed `f90: 1` for direct light, so `specularF90` has no say.

**Street lamps** go out by day (`LAMP_HOURS`, the hours of the light they throw): the glass of the street's and the landmarks' lamps is
moved into a uv cell of its own when the zone is built (`shiftSurfaceU`), so the same glass indoors keeps burning. Braziers burn on;
the Rift's and the shrine's crystals have no day.

**Rain with depth** (`PrecipitationSheet`): 3,200 thin quads instead of 4,000 white lines. A drop is as wide as a drop and never under a
pixel; what a far one gains in width it loses in opacity. Near the lens it fades, its light is the horizon's (grey by day, dark by
night), and it stays put in the world as you walk.

**Near the lens**: motes fade out between 2 and 7 m plus a share of their size (`LENS_FADE`), world particles between 0.7 and
2.4 m, sun shafts between 8.5 and 17 m (light stands behind people, not on their faces; a scene's camera is 2 to 6 m away).

**A harvest wave lands softly**: the environment re-bakes on the way (every 0.06 of the share), the lamps dim with the front, and what
is left when `setHarvestLevel` ends the wave is eased over 1.2 s (`HARVEST_SETTLE_MS`). Without a wave the level still cuts.
Measured over a wave at 20:24 in Mirevale, mean brightness of the picture: it fell from 39.8 to 21.1 in the frame it landed, now 51.2 to 51.3.

## The ground comes alive: grass carpet, flowers, bushes, far forest, water (2026-12-24, SPEC §10.5.4, §10.5.6, §10.5.7, §10.2.5)

The adventure view looks along the ground, and the ground was a flat texture with loose tufts. Decisions, all render-only
(no plan, heightfield, walkable mask or collider changes):

- **The meadow map** (`zone/meadow.ts`), baked with the zone in resumable steps (about 0.3 s of build, 4 rows a step): a
  640² square over the field and 24 m of skirt. Per texel the terrain height, the cover (metres to the nearest thing grass
  keeps off: path, plaza curb, worn earth, wall, water, pocket, solid set-piece, steep slope), the blade height, the flower
  density, the blade colour and the frost on its tip. `MEADOW_STYLES` says how each biome grows (closed carpet in the grove,
  islands of marram on the sand, tussocks through snow, wire grass on ash, sedge that glows at night in the shrine and the
  rift); palettes and region looks may differ (`PALETTE_STYLES`, `LOOK_STYLES`). `terrainChunkSteps` hands its layer fields on,
  so the map costs no second `splatAt` pass.
- **The carpet** (`worldfx/meadow.ts`): three instanced draws (near blades, far blades, flowers), one material, one program,
  no buffer written after boot. Each instance owns a cell of a square that repeats over the world; the vertex stage picks the
  copy nearest the square's centre, which slides ahead of the lens, and reads the map there. The three textures are fixed in
  size and refilled per zone, so nothing is re-bound. It is a world effect, not a zone child: it binds no zone material (Ewa
  Utopia stays at 46 of 48) and compiles once, in the warm-up. Blades thin by a random threshold each while the rest grow
  wider, so nothing pops; past 66 m the terrain's own colour is all there is.
- It keeps the ground-cover discs (`ScatterMask.rasterise` copies them to a 96² texture when they change: arena rings, revealed
  creatures), the detail distance, the walkers' `push`, cloud shadow, wetness, frost and the harvest drain (and a harvested
  field stands lower). It hides in a pocket hall.
- **One wind** (`materials/wind.ts` `gustField`): bands of gusts that run downwind at about 7 m/s through carpet, tall grass,
  trees and over the water (ripples roughen in the same bands). It replaces the per-vertex 3D Perlin gust, which stood still.
- **Flowers** are stems with a nodding head, in the meadow. `flower_patch` is no longer a scatter kind: the scatter's points, the
  verge clusters and the hand-placed props are discs in the map. `buildFlowers` is left for the halls.
- **Bushes** (`buildBush`): two or three lobes; half the cards stand edge-first out of the lobe, so leaves break the outline.
  A biome whose bush leaf is grass (salt) grows `buildTussock` instead, one with needles a low mountain pine: leaf cards cut
  from those two textures are hay bales and floating planks at eye level.
- **Tall grass** is 1.38 times as tall (`GRASS_SHAPES`) and tinted cooler and deeper than the meadow (`TALL_GRASS_TINTS`), so an
  encounter patch stands over the carpet at knee to hip and shows as one from afar.
- **Loose tufts** (`grass_tuft`) are only scattered where the meadow grows in patches (`CLOSED_CARPET`); under a closed carpet
  they cost thousands of instances nobody saw. A town without encounter grass then binds one material less.
- **Trees**: a lower storey of clumps round the trunk (`midClumps`), conifers in whorls of bent boughs (`boughs`; the needle card's branches
  run along its u, so u goes from trunk to tip: laid across the slope every bough was a pile of planks), in the heights with tongues of
  snow on every whorl (`TreeShape.snow`), dead trees that keep their arms at every tier. lod1 / lod2 crowns have more, smaller
  cards (six read as a plate on a pole), and the skirt's treeline runs 46 m
  deep instead of 26, thinner and taller toward the back (`TREELINE`). Crowns past the first rank are not given to the
  collider: no camera reaches them.
- **Water** (`materials/graph.ts` `WATER_LOOK`): index of refraction 1.75 instead of 1.333 (deviates from §10.5.6), so the sky
  takes over at the angles this camera sees; two ripple sets, each at its own angle (on shared axes they wove a cloth), one
  running with the wind; ripples lie down with distance; the caustic net is finer and stays within 15 m; the foam is lace; on
  `medium` / `low` (no backdrop copy) the shallow bed shows as a colour that sinks away over the first metre.
- **Path rims** (`terrain/mesh.ts` `RIM`): the path and worn-earth lines wander by a hand or two and the blades grow over them. Footsteps
  still read `splatAt`, so a puff may differ from the drawn ground by up to 0.4 m at a rim. The rim itself is chosen by the pixels
  (`materials/terrainEdge.ts`; amends §10.6.1's exact iso-lines): path, worn earth and ground overlap by a hand (`EDGE_BAND_M`)
  and carry their signed distances (`ewaEdge`), and each pixel adds the same fine noise and keeps one layer, so no polyline and
  no corner shows. Geometry without the attribute keeps its program. The plaza is still cut clean: its curb stands there.
- **Beds of tall grass** (`terrain/mesh.ts` `BED_DAMP`, the fourth number of `ewaEdge`): no worn earth breaks through a bed (the rim
  noise lifted it over the threshold); the ground there is softly damp instead, most on sand. A coast's detail layer is
  `salt_sand` like its ground (was `wet_rock`: black slabs in the sand), so its verges and shore are damp sand too.
- **Crowns at the lens** (`materials/occlusion.ts`): what is in the way of the trainer and is foliage is gone, not kept to an eighth in
  a dither pattern (a crown is many layers deep). A scattered tree whose foot is within `treeM` of the lens goes as a whole, crown,
  trunk and snow, so no slice hangs where a cut runs; bushes and grass only go within `lensM`. Walls, roofs and props keep the
  see-through they had.
- **What every pixel pays for** (`materials/triplanar.ts`, `materials/clouds.ts`): seen along the ground, each terrain read is at its
  dearest. Triplanar surfaces read the projection from above once and the two from the sides only where the surface leans past
  about 14 degrees (`TRIPLANAR_FROM`; the blend is a little crisper there than §10.2.4's). Cloud shadows come from a baked 256²
  gradient-noise tile read twice instead of two 3D Perlin noises on every lit pixel (same quantiles to 0.01, so the same cover).
  Scatter buffers are written nearest slice first, water runs its two noises only at the bank and in the shallows close by, and the
  meadow's vertex stage leaves after one read for a blade that does not stand or is not in the picture.

Cost at `low` (1440 x 900, detail distance medium, the dev iGPU). Its clock wanders, so two pages cannot be compared in ms; the
bench divides by the same page with the zone hidden. Whole round, before to after: Mirevale's river 13.9 to 7.5 (51 to 34 ms), Mire
Route's tall grass 17.3 to 17.2. The meadow alone, switched off and on in one page: 1 to 3.5 ms.

Weak spots: a tall-grass patch takes up to half a frame (two-sided alpha-tested blades, as before this round; the meadow's
opaque single strips would be the way out); conifer boughs right before the lens dither over much of the picture; the
meadow is one square of 640² per zone, so Ewa Utopia has 1.3 m a texel.

Tests: `meadow.test.ts`. Pictures: sandbox `?zone=<id>&view=adventure`.

## The over-the-shoulder battle (2026-12-24; deviates from SPEC §10.7.4 / §10.7.5: 12 m, -28°, +12°, the CameraWork rows, 5.5 m)

The battle camera looked down along the line between the two creatures (12° off it), so a tall one of yours hid its foe, and
after the adventure view a battle start was a step back up into the air. Now it stands low behind the player's side and well to
its right: yours large on the left in front, the foe in the middle distance on the right, a horizon behind them.

- **The solver** (`camera/battle.ts` `sideShot`): the closest orbit round the arena centre in which (1) a vertical plane through the
  camera separates every foe's box from every near box (`sidesGap`, at least 1.2°): nothing of yours can cover the foe,
  whatever the heights; (2) all feet are above the DOM panel and all heads under the bars' band (T2, as before); (3) yours fills at
  most 45 % of the frame's height (50 % from 2.4 m up); (4) everybody is inside 90 % of its width. Yaw 42° to 72° off the axis,
  pitch -13° (-10°, -7° when that gets closer: a foe that towers over the shot is looked up at), lens 40°. `pan` turns the view so the
  pair is centred. The boxes are the bodies' real ones: `CreatureModel.shape` (width and length per metre of height, read from
  the geometry), or the card's width for a 2D battler (`CreatureBillboard.extent`).
- **The proof** (`battle-framing.test.ts`): every body of the catalogue (216, forms included) against the smallest, tallest, widest and longest on
  either side; a grid of boxes up to 4 m tall, 1.5 times as wide, 1.65 times as long, as bodies and as cards, at 16:10, 16:9
  and 4:3; and the extremes through the real rig, box corners projected.
- **Where they stand** (`Stage.layout`): `battleSeparation` (3.2 to 6.6 m, 2.6 m of air plus half of each body), so two small ones are not lost on
  the ring. Doubles keep 5.5 m, the two of a side 1.8 to 2.4 m apart, a body wider than 2.1 m drawn smaller there: at true size two
  legendaries stood inside each other. With wide ones the outer battler stands up to 0.6 m further back, out from behind its partner. Creatures under 0.8 m are drawn a little larger in a battle (`battleHeight`: 0.2 m stands
  0.4 m); at true size ampmite was 18 px tall. A battler already standing walks to its new place when a switch changes the
  distance; a 3D body that lands after its card is laid out again.
- **The trainers** face each other: yours at the left side of the ring, past its creature, the other one behind and left of the foe, in the gap
  between the two creatures (`TRAINER_SIDE_DEG` 70, `TRAINER_FAR_DEG` 35; point-symmetric at 45° both stood outside the picture).
- **The ring opens to the camera**: six rope posts on five eighths of the circle, the gap at the camera's bearing, and the beacon pylons at
  +106° / -22° from the toward-camera axis (at ±40° one stood in the lens).
- **The clearing** (`Stage.maskArena`): grass, bushes, rocks and trees in the ring and on the whole way from the lens to both sides are gone
  while a battle lasts. They shrink into the ground as the ring rises and grow back as it sinks (the mask discs' floor follows the rise),
  then the still shadows are drawn anew (`StageDeps.shadowsDue`). The lens side is one disc, half the way out plus 3.5 m wide (a crown's
  reach), at least for a lens 9 m out and never smaller again in the same battle; it takes a stage slot (`STAGE_COVER_SLOTS` 10), so the
  creature reveal has 15. What was built stays, and still fades when it stands before the ring (the occluder fade, `renderer.ts`).
  A battle camera therefore keeps its place; only one the player dragged round leaves a crown. It stays 0.45 m over the terrain, and wherever that lifts it the view is tilted back until the
  pair rests just above the panel (`correctTilt`): small ones stood high in the frame over a field of stone. The shot is
  framed on the ring's own centre and floor (`rig.setRing`), not on the ground under the player's feet. Looked at on 17 grass
  patches of mire_route, hollow_route and ewa_utopia, those with the most trees round them.
- **The stadium** has the same shot with a 50° lens: on its flat floor out to 6.2 m, over the seats beyond (`arenaPitch`). Its geometry is
  untouched. Giant raids keep their own shot.
- **The idle swing** is 0° to 10° and only opens the shot. The drag is unchanged (70° either way).

- **Giant raids** (`GIANT_*`): the shot backed 25 m off into the trees when a big creature stood in the near row, and everything was small.
  Nobody of that row stands taller than 2 m now, the giant 9 to 12 m (it was 15), the lens is 56° (46), the distance from 10 m; the field
  is cleared to 9 m round the centre and 7 m round the camera, grass, props and trees.

**Cues** (`CAMERA_WORK`). `attacker`, `defender`, `impact`, `wide`, `throw` lean the held shot: `push` is now a share of its distance, the aim goes 40 % of
the way (`CUE_AIM`). `close` (new: the attacker of a big move), `target` (new: the one it hits, from 170 ms before it lands) and `ko` (low, looking up
at the one that falls) are staged close shots of one battler (`closeShot`): a cut in, a slow creep, a cut back (eased, the lens
swung through a spectator). All
stand on the same side of the battle axis. A 2D card is filmed from the battle camera's own bearing (it has one side). The camera
of a close shot stays within 4 m of the ring's centre (7 m for a card, on the open side): a 3.4 m creature is held by a wider lens (to
58°), because the plain distance stood it out among the spectators and the bushes.
Doubles and raids lean instead of cutting. With `effects.shake` off (reduced motion does that) no cue moves the camera at all.

**Weight.** A lunge gathers back, runs up to its target (`Stage.reachOf`, to 15 cm between the bodies) and strikes on the damage frame: the
timeline gives it `wind-up + dash + 320 ms` (`LUNGE.backMs`), and the rig's clip runs at two paces so its own strike lands with it. It used to peak
0.9 m out, 120 ms in, a third of a second before the hit. The knock-back and the reel scale with the HP the hit takes and against
the body's size (`setRecoil`); stone dust and chips fly from the target's feet (`WorldFx.kick`); a pose cut short hands over its offset, so
no body jumps. Under a third of its HP a 3D body slumps and sways (`setWeak`; the HUD's own bars tell the stage). A faint falls
whole, hits the ground with dust and a jolt at 55 %, then dissolves.

Client: `HITSTOP_OF` freezes 30 to 120 ms by the HP taken (it was 50 for all), `SUPER_HOLD` hangs 110 ms before a super effective hit,
`CLOSE_UP` says what a big move is (90 power, 42 % of the HP, or the last of it). A plain hit's turn grows by less than 10 %
(`timeline.test.ts`).

**The clear line** (`stage/sightline.ts`, `Stage.clearSightline`): nobody stands between a staged shot's lens and its subject. A Majin or Tenjin
transformation turns round the creature inside the ring, so its lens passes behind the other trainer: his hair hung see-through over the picture, then
the back of his head covered the shell. In a transformation the other side's trainer is now out of the picture from the first frame until the lens is
on its way home; the creature's own trainer, whose close-up opens it, from the moment the shot is the creature's, if they are in the way; the
partner creature and the opponents too. The battle camera's close shots (`close`, `target`, `ko`) take out whoever is in the way, spectators included,
for as long as the shot lasts. Out means the body and its contact shadow (`CharacterPool.setVeiled`, apart from the client's `setHidden`; a
creature by its object), never a see-through ghost, and once out they stay out until the shot is over, so nobody flickers. Everybody is back when it
ends, is cut short or the arena goes. A signature move plays in the held battle shot, in which nobody covers a battler (checked for small, middle and
large), so it hides nobody.

## The HUD on its own canvas (2026-12-24, deviates from §10.9's quad)

The HUD was one quad over the picture, so it had the picture's pixels: on an integrated GPU (preset `low`, dynamic resolution)
the party strip, the clock, the bars and every nameplate were as coarse as the world. With `RendererOptions.hudCanvas` (the
client's second canvas, over the game's and under the DOM) the layer draws there at the screen's own pixel ratio, at most 2,
and the renderer draws and uploads nothing for it. `setShown` hides it under a staged sequence. Without the option (the
sandbox, the trailer's films) it is the quad as before.

## Pages the browser keeps (2026-12-24)

Headless Chrome grew to 2.4 GB after four zones and 4.8 GB after a tour. Measured with the live GPU bytes counted at
`createBuffer` / `createTexture` / `destroy`, a forced GC before each sample, and the private bytes of Chrome's processes.

**Zone changes in one page do not leak at that scale.** Mirevale, two crossings later and five crossings later: geometries 583,
attributes 1,843, buffers 107.6 MB, programs 274, listeners 12 each time; GPU process 1,346 / 1,356 / 1,355 MB. Seven zones in a
row, prepared ahead as the client does: 1,364 MB at the first, 1,574 at the highest (two zones stand while the next is prepared),
1,538 at the last. A reload (F5) gives everything back too: 1,101 / 1,131 / 1,127 MB.

**Leaving a page through a link does keep it.** Chrome holds the old page frozen for "back" (the back/forward cache) with its GPU
device, also a page with an open WebSocket, a held Web Lock or an `unload` handler (Chrome 159, all three tried). A sandbox page
per zone (`?zone=<id>`) is exactly that: about 1 GB in the GPU process and 0.37 GB in the page's for every page left.

| GPU process / page process, MB | before | now | cache off |
|---|---|---|---|
| a zone left for an empty page | 1,072 / 396 | 810 / 216 | - |
| third zone page, two old ones held | 3,116 / 1,139 | 1,701 / 761 | 1,108 / 392 |

- `worldHost.ts` `watchPageCache`: on a `pagehide` that says `persisted` the world is disposed; a page that comes back reloads. A
  reload or a closed tab is not `persisted` and does nothing extra. The sandbox does the same.
- `scripts/shoot.mjs` starts Chrome with `--disable-features=BackForwardCache`: pass it to any Chrome that visits several pages.
- **What stays**: about 0.3 GB of GPU process per kept page. The buffers and textures are gone and the device is destroyed; dropping
  every reference to the renderer as well gave back only another 0.1 GB. Whose the rest is was not found. Measured in the sandbox,
  not in the client.

**Open: a texture per cold crossing.** Without a prepare, about one crossing in two leaves one 512 px linear map (ORM or normal,
0.35 MB) that nothing frees: `info.memory.textures` in Mirevale 144 / 146 / 148, four crossings apart. It is uploaded by
`Bindings._createBindings` during the next zone's compile (the H5 mechanism, so a build with an old texture in it). Updating the
shadow pass's `reference(map)` nodes in `refreshCachedTextureBindings` was tried and changed nothing.

**Programs** stay between 266 and 275 whatever the zone: they go with their zone, and about 250 are the boot's own (`baseline`). Over the
128 of SPEC §50.2.2, a budget matter and not a leak. 64 are the thrown orbs (`worldfx/thrownOrb.ts`: each `InstancedMesh`, and
its warm-up twin, gets a vertex program of its own), 71 the shadow pass's vertex programs.

Bounded, and kept until the renderer goes: node builds (`buildKeep`: 78 after four zones, 78 after a second lap), creature bodies
(216, 122 MB decoded if a session meets every one) and people (75, 44 MB).

Test: client `page-cache.test.ts`.

## Towns that live (2026-12-24, not in the SPEC)

`worldfx/life.ts` (`WorldFx.life`) holds three draws for the small life of a place. All three are placed in the vertex stage, drawn unlit in the
colour lit particles take, compiled in the warm-up frame and with every zone (`persistent`).

- **`smoke.ts`**: 13 puffs per chimney, at most 10 chimneys. The house generator notes a chimney's top on its geometry (`userData.chimney`).
  `hearthLevel` follows the hour: most in the evening, some at breakfast, a few houses at noon; more in the cold and at the forges, where three of the
  puffs are sparks. Stays with reduced effects.
- **`leaves.ts`**: 64 tumbling leaves in a 34 m box round the focus: green and gold in the grove, petals in Solenne, rust over the graves, ash flakes at
  Cinderhold, soot at Forgewall. Nothing where nothing grows.
- **`flyers.ts`**: 23 flyers of one mesh (a body, two wings of two joints), eight numbers each per frame. Flocks cross low over the horizon, because the
  adventure camera sees 7 degrees of sky; gulls hang over the coast's water, bats over vesper country at night, butterflies within 15 m over the plan's flower
  beds; birds go up out of the grass before somebody faster than 5.4 m/s (`onStartle`, the client's sound).
- `setShare(k)`: the preset's share of leaves and flyers (0.6 on `low`). Reduced effects (`effects.shake` off) take both away; indoors all three are off.
- **`stage/broom.ts`**: a townsperson's broom in the vertex layout and bone count of the people, on their material: no program of its own. `hold` lays the
  pole through both wrists, `carry` over the shoulder.
- **Two acting clips more** (`people/acting.json`): `bench` (a seat 0.47 m high; the root stands 0.36 m before the bench's middle) and `sweep`.
- **`CreatureBillboard.setRest(nod, crouch)`**: a 3D body tips forward to graze and lets itself down to sleep. The card ignores it.

Tests: `town-life.test.ts`, `acting.test.ts`.

## The crowd (2026-12-24; replaces the figures in the notes on the PvP stadium)

From the low battle camera the stadium's crowd was boxes with a ball on top. `stage/crowd.ts` is the crowd now, for the bowl and for the halls.

- **People.** Two figures (front four rows 160 triangles or so with eyes, trousers and hands; the rows above 58 vertices), made different per
  person in the vertex stage from one seed: height, width, short hair, long hair or a hat, bare arms. Between two aisles they are a block of
  fans: three in ten wear its colour, the banners (7 % hold one) all do. Carbon, paper, blue, deep red, ochre; no green, nothing glows.
- **Motion** is a function of one clock, `crowdMood` (three uniform writes a frame, hit-stop freezes it): breath and sway, the wave round the bowl, and a cheer, each
  person up to 0.4 s after the other: up from the bench, one arm, both or none in the air, jumping, sitting down again. A small cheer only gets the
  keen ones up. Within 4 m of the lens nobody stands and no banner is drawn (full from 6.5 m), so no arm ever crosses the shot.
- **What they cheer** (`Stage.cheer`): a KO (1), a hit of strength 0.55 up (the timeline's `HIT_FORCE`: about a third of the HP), a creature coming out (0.5). The spectators round
  the ring hop, one after the other, everywhere, which is what the league hall has: it has no stands. With `effects.shake` off a cheer keeps 0.3 of its power.
- **The gyms' benches** (`stage/hallCrowd.ts`) stood empty: they fill while a battle is fought beside them, in the arena's accent colour dulled (a green one
  turns to ochre). The interior generator only notes where they stand (`userData.ewaStands` on the hall group).
- **Draws.** `CrowdMesh` is a plain mesh over an `InstancedBufferGeometry` with named per-person attributes, so every block shares one material and one
  program. The bowl is ten blocks round the compass times front / upper rows, culled one by one, plus one draw for the banners; the front rows
  are drawn first.
- **Cost** (Intel iGPU, 1440 x 900, `?demo=arena`, 14 paired runs with and without the crowd, frame plus GPU drained): old crowd 1.17 ms on `low`, 1.26 on `high`; new
  0.92 and 0.71 in the same view. It is all pixels: halving the vertices changed nothing, the matte material (Lambert) took it from 1.5 to 0.9. That one gets no light from the
  sky's reflection, so its colours are lifted (`crowdGain` 1.9, halls 1.35). The gym benches: 0.14 to 0.35 ms. Under load the
  protocol's own noise is over 1 ms (a hall with nobody in it read 1.4), so compare only runs taken together on a quiet machine.

Tests: `crowd.test.ts`, `arena-backdrop.test.ts`.

## Load time, the third round (2026-12-24)

Measured with `scripts/measure-load.mjs` (a new Chrome profile loads `/play` cold, then warm; boot marks, downloads, every pipeline with its
time, long tasks, frame gaps, CPU profiles) on the user's laptop at `low`, Mirevale, production build. Walking after:

| | cold | warm |
|---|---|---|
| before | 15.0 to 17.5 s | 9.5 to 11.1 s |
| after | 6.2 to 7.4 s | 5.1 to 5.2 s |

(two pairs back to back on a calm machine; with other work at 100 % CPU 39 to 68 s against 21 s cold, 28 to 56 s against 11 s warm).
The longest gap after the first frame is as before (120 to 170 ms, mostly the first second). The dev server adds about 6 s cold: a thousand unbundled modules.

Per phase, the same four runs (s):

| | page, session | device, first frame of the sky | boot compile | creature textures | the zone's first view | walking |
|---|---|---|---|---|---|---|
| cold before | 0.6 to 0.7 | 1.7 | 7.8 to 10.4 | 1.4 to 1.7 | 3.3 | 15.0 to 17.5 |
| cold after | 0.6 to 0.7 | 1.8 to 1.9 | 3.0 to 3.2 | 0.3 to 0.7 | 0.3 to 1.1 | 6.2 to 7.4 |
| warm before | 0.5 to 1.0 | 1.2 to 1.4 | 5.2 to 5.5 | 1.2 to 1.9 | 1.1 to 1.5 | 9.5 to 11.1 |
| warm after | 0.5 to 0.6 | 1.2 | 1.2 to 1.7 | 0.6 | 1.1 to 1.6 | 5.1 to 5.2 |

Where it went, before: 0.6 s page and session, 2.5 s device, materials and first frame, 8 s boot compile, 2.3 s creature textures, 3.7 s the
zone's first view. The downloads (39 MB of materials) ran beside it and held nothing up. A lit surface's fragment shader is 60 KB of WGSL
and 260 ms of driver time alone; eight at once finish in 950 ms, so what counts is how many there are and that none waits for another.

- **Two waves** (`compileQueue`): the scene passes of every near unit, then their shadow passes. The two need different renderer state, so unit
  by unit they took turns, about ten rounds, each as long as its slowest pipeline. `enterMode` lets a unit of the running mode join whoever
  waits. `COMPILE_CONCURRENCY` 8 (was 4).
- **The orbs** (`worldfx/thrownOrb.ts`): three gives every `InstancedMesh` its own program (its uuid is in the key). Ten kinds, ring and gem, in
  the world and on the battle stage: 64 programs and about 40 shadow variants. Plain meshes on two materials now, made when a kind is
  first thrown. Programs in Mirevale 259 to 114 to 140, depending on the weather and what is loaded (the cap is 128).
- **No MaterialX noise in the surface graph** (`weatherSurface.ts`): puddles and frost read the cloud tile. It was half of each compile.
- **While the zone is built** (`compileGrowing`, `ZoneBuildDeps.onRoot`): each finished child of the root with a material and layout not seen
  yet (`pipelineKeys`) starts to compile. Not before the first frame has baked the sky's light.
- **`lit`**: `precompileObjects` waits for that frame too. The environment is part of every lit program; a body compiled before it was
  another program, and the first frame built the right one on the spot (1.4 s of a still picture).
- **The player's body and the partner's** are asked for at boot (client `prepareBodies`; `rendererInternals` knows the host from
  `beforeWarmUp` on), not once the zone stands. The party's battle cards compile right after the
  first frame (a battle can be a few steps away), auras, orbs and the neutral billboard behind the first view.
- **Rain, smoke, shafts** draw in one pass (`forceSinglePass`; flat quads need no back and front), and the rain compiles at boot: a game that
  opened in it built it inside its first frame.
- The key art behind the boot overlay is memoised: it rendered again with every tick of the progress bar (1.2 s of the main thread in dev).

What is left: the zone build (2 to 2.5 s of the main thread, halls and scatter most), 0.7 s until the KTX2 transcoder and the first materials
are ready, and `predictView`, which still guesses the diorama's view (nothing was missing from the adventure view's first frame here).

## Four towns with a face (2026-12-24, SPEC §10.2.4 paint, §10.5.4 as amended)

Saltmourn, Skyrend, Stormrook and Marrowdig beside Mirevale, from behind the trainer at `low`, at noon, dusk and night. What
held them back was the same in all four: the library has surfaces but had no paint, so a town was the colour of its stone; the
landmark's foot was blank and its head out of the picture; nothing hung over the square; nothing stood on the horizon.
Render-only: no plan, heightfield, walkable mask, footprint or warp changed.

- **Paint** (`Parts.paint(hex)`, `Parts.repaint(surface, hex)`, `materials/graph.ts`). Every zone geometry already carries its
  surface's albedo as a vertex colour (the harvest level-2 colour). Where a builder writes another colour, the material re-tones
  its texture to it: the texture gives light and dark, the paint the hue; painted glass colours the light in it. One graph for
  painted and plain, so no material, no program and no attribute more, and a harvested house drains from its own colour. Not on
  triplanar surfaces (the ground's): there the graph never looks. A built prop taken apart by `addPropTier` keeps its paint.
- **A loud bake, softened** (`SurfaceExtras.albedoSoft`): the barnacles of the coast's roads read as noise at eye level and the
  pits of cloud stone as mould. The texels go toward the surface's mean colour and the baked occlusion lifts by as much.
- **Houses** (`generators/buildings.ts`): `paints` by house number, `grandPaint` for the gym, a studded `cornice`, `banner`s hung
  where a gym's front has the fewest windows, `snow` on the roofs, `rods` on the ridges, `wheels` along a tall plinth. A house
  whose ground falls more than 0.9 m under it had a block with a few steps on top (Skyrend's and Marrowdig's gyms): now a flight
  of stairs of the same depth, buttresses and a moulding. `lod1` (from 24 m at `low`) keeps frame, window frames, bars and
  shutters as flat strips, 2 triangles each: the houses across a square were blank boxes, in every biome with timber.
- **Over the square** (`generators/townscape.ts`): lines from the landmark to every house within 40 m and (sky, storm) to the
  lamps round the square. Signal pennants with lanterns, prayer flags, three-wire cables with insulators and crystals, an ore
  ropeway with tubs. A line over rising ground is drawn tighter, so it keeps 2.7 m over it. They cast no shadow: thin things left
  a row of blots on the snow, and each chunk of them was a draw per cascade.
- **Landmarks**: the lighthouse banded red and white with a keeper's porch, floats, a drying net; the sky shrine lacquered, gilt
  along its hips, a great bell under it, steps on every side; the coil tower wound with a glass tube full of lightning, its square
  a circuit let into the paving (`circuitSteps`); the headframe a braced tower with a cage, a winding engine, a tramway whose tub
  stands on its wheels (it floated).
- **The horizon** (`HORIZON`): peaks round Skyrend, two lines of pylons past Stormrook, and behind Marrowdig the ribs and the
  skull the town is named for, with two ribs over each road out. Saltmourn has boats at its piers and sails beyond (`HARBOUR`).
  Painted marble and plaster, not the ground's rock, snow and chalk: those are sampled along three axes, and a peak fills a good
  part of the sky (2 ms a frame of Skyrend's arrival at `low`).
- **The ground**: where a palette's worn earth is the path's own surface (Skyrend's gravel, Marrowdig's sandstone) the two are
  one shape: the `dirt` rim lay round every path like a burn.
- **Light**: the lighthouse lamp 60 to 700 over 32 m and the coil tower's crown 30 to 420 over 28 m. They hang 9 and 12 m up,
  so 60 candela reached the deck as nothing.
- **Seen in the client afterwards, three things that were wrong**: a gym's type emblem hung in the air before its roof (it was placed
  on a gable, and a gym's front has none): now on the sign board over the door. The flight of stairs before a high house ended
  up to 0.4 m over the ground, which falls on in front of the house: `STAIR_FOOT`. The brass of Stormrook's circuit glittered underfoot
  at `low` (48 windings to a metre on a strip 24 cm wide): `strip` takes a `uvScale`.
- **The arrival view** has a tilt (`ArrivalView.pitchDeg`, `CameraRig.tiltTo`): these four are seen from -8 degrees instead of
  -15, so the landmark's head and the horizon are in the first picture. It stays until the player's next drag.
- **What it costs**, at `low`, detail distance medium, the arrival view (frame time over the same page's frame with the zone and
  the meadow hidden, old and new sources side by side, median of five): Saltmourn 4.52 to 4.96, Skyrend 5.37 to 5.87, Stormrook
  4.71 to 4.99, Marrowdig 4.62 to 4.79, so 4 to 10 %. Draws in that view 158 to 168, 201 to 222, 144 to 186 (before the lines
  were merged into one chunk), 161 to 185; one program more in each, at most one material more.

## Leaders' halls (2026-12-24, SPEC §10.7.12)

`stage/boss/`: every hall was the same grey courtyard with the same benches. Each leader's rule (core `hall.ts`) now has a set piece that stands
in it, and the rule moves the set: three coils that light one a turn, iron that runs further along the floor with every Fire hit, slabs that
come apart course by course. Nothing about the rule has to be looked up while the arena is in the picture.

- **Where a set may stand.** The battle camera looks from the front right to the back left, so that quarter is the stage; `RING.clearM` keeps
  the trainers, the ropes and the lens free (`boss.test.ts` holds the solids against the trainers' places). What should be read in the
  battle frame has to stand under about 2.8 m at the back wall: the first coils were 3.4 m and lost their heads.
- **Exposure is borrowed, not owned.** Signatures and staged sequences save what they find and put it back; the hall writes its own only while
  none of them plays (`BossStage.update` `busy`).
- **One program a material.** Two node materials of one graph share the first one's uniforms in three's cache (`cinemaKit.ts` found it):
  `veil` / `ownProgram` give each its own key. Forget it and the second band of script writes what the first one does.
- **Growing things** (`hallKit.ts` `Growth`): a vertex holds the point on the line, its way out from it and when it comes out; the vertex
  stage draws it. One uniform grows a tree, and there is no geometry to rebuild.
- **A set is kept for the next try, what the last one left is not.** `HallSet.reset` puts it back to how it was built and `BossStage` calls it each time a
  set rises: a new variable in a set belongs in its `reset` too (`boss.test.ts` plays every kind twice and compares). Leaving the zone evicts the
  textures of a kept set, so it asks for them again when it is prepared and when it rises.
- **The people round the ring go** while a hall is up. They stood exactly where the sets stand, and the benches are full anyway.
- The two shots cut inside the ring like the face-off does. The leader's is taken from their own front (their body's axis), not from the
  battle's: trainers stand off the axis and the first try had every leader in profile.

## The world remembers itself (2026-12-25, not in the SPEC)

Somebody who comes back used to wait for the driver: the land stood after four seconds, its shaders after eight. `LoadZoneOptions.sketch` shows it at once in flat
colours (`sketch.ts`) and the real thing takes over from where the player stands outward.

- **One small program draws every solid**: the surface colour all zone geometry carries in its vertices (harvest level 2 is drawn from it), in the hour's sun, sky and fog. A
  stand-in is a child of the mesh it stands for, with its geometry and its matrix. No stand-in for leaves, grass, water, glass: they grow in. Of a mesh with several materials
  only the solid groups are drawn. What stands on the ground steps aside for the lens like the finished thing.
- **Order** (`remember`): the boot's own programs (only who is in the first picture, `FIRST_PICTURE`), the first frame, then the zone's scene passes by distance, the effects the boot
  left out (rain, meadow, fish, smoke; gated until then, `hideUnready`), what is far, and last the shadow passes. The static shadow map is held (`sunShadow.hold`) until those exist.
- **No program inside a frame** (`installLatePipelines`): what a frame draws unasked is compiled beside it while the world fills in, and three leaves it out until then. Behind a
  driver that is busy with a zone, one such program was a frozen picture of one to three seconds.
- `RendererOptions.sketch` tells the boot. WebGPU only. In the sandbox: `&sketch=1`.
- A compiled unit is shown when its programs are there (`whenDrawable`, `installSharedPipelines`): three gives a second mesh the pipeline of the first without a promise while
  the driver still works on it. The stand-in of a tree went too soon and its depth twin cut its shape out of the world, in black. Only the showing waits, never the worker.
- What the boot left out stands on the gate layer (`Unready`), and only `remember` takes it off. Whoever stops it half way, or loads a zone without it, calls `freeUnready`.
- New in a zone and solid? It needs the `color` attribute to be in the first picture. New among the warm objects and in every first picture? `FIRST_PICTURE`.

## A walk past 17 places at four hours (2026-12-25, not in the SPEC)

136 pictures at `low` in the adventure view (6:24, noon, 18:42, 22:00), looked at side by side; the ugliest were repaired.

- **Amber ground at night**: the window code began at a texture coordinate of 64 and the ground is mapped in world metres, so all of it east of x = 64 was a lit
  window's sill. The code begins at 1,088 (`WINDOW_FROM`). Anything new that carries a code in a uv: mind what is mapped in metres.
- **Crystals** (`dressing.ts` `CUT`): `ring_light`, `void_glass` and `lightning_glass` are cut like the Rift's shards; as even light they were white paper. The lamps of
  the shrine and storm sets go through `shard` too, half as bright again (`LAMP_GAIN`).
- **`SurfaceExtras.matte`**: metal underfoot. The roads of the Eclipse shrine (`star_iron`) and the Celestial Spire (`gold_leaf`) glittered in every texel.
- **The Celestial Spire's road** is `lichen_stone` in a tone of its own (`Palette.stoneTone`, `setTone` on a stone): slabs that were gilded once, the lichen's patches as what is
  left of the gold, dust in the joints. Plain `gold_leaf`, matte, was a strip of yellow paint. A stone's tone goes into its albedo's scale and bias (`SurfaceParams.dye`): no
  uniform, no program; the next zone's palette gives it back.
- **Reeds and far grass** are blades (`grove.ts` `reedClump`, `nature.ts` `FAR_BLADES`): no tier of any grass draws the whole card any more but the ground tuft's far one.
- `wet_flagstone` has `albedoSoft` 0.62: a white net lay over Stormrook's roads. Skyrend's lamp is #ffc27a, no longer salmon: on moonlit snow that was pink.

## A frame on a laptop (2026-12-24, not in the SPEC)

Measured in the real client (production build, `node scripts/measure-frames.mjs`), quality `low`, 1440 x 844, Intel UHD of a 13th-gen Core: nine
tenths of the GPU's frame was the one scene pass, and four fifths of that the arithmetic of its pixels. The same scene in a flat colour took 5 of
29 ms in Mirevale and 9 of 90 in the tall grass of the Mire Route; half the size took 0.44 of the time; no single group of objects stood out.

- **Foliage in two steps** (`materials/depthTwin.ts`). A meadow is ten and more layers of alpha-tested cards, each running 1,300 lines of
  shader. Every card material has a twin that writes depth only (leaf outline, wind, the fade before the camera), and the scene pass draws all
  twins first. What is hidden is then turned away by the depth test. Hooked into `Renderer._renderObjects`, so nothing joins the scene graph and
  `compileAsync` brings the twins' pipelines along. Its velocity output must stay out of the graph: three's node remembers an object's last
  matrix once per use. The twin lies behind its card by a `polygonOffset`: two programs need not agree on a position's last bit.
  Drawing the ground last as well was tried: no gain.
- **The same picture from fewer instructions** (`lighting/lean.ts`). Motion vectors: three multiplies four 4 x 4 matrices per pixel; the vertices
  do it now. Shadows: ten sines and ten cosines per pixel became one of each (the five taps are a constant disk, turned), and the maps are
  read only where they can darken something: not on a side turned from the sun, not past their fade, not where the zone's own shadow is full.
  The baked sky: face and place once per direction, not once per read. `mapAt`: no `Texture.matrix` for maps that have none. The fade before
  the camera asks first whether a pixel lies behind the player.
- **Matrices only where something can have moved** (`matrices.ts`). three recomputed every object's matrix before every render call of the scene
  (the picture, the actors' shadows, the static shadows). The scene's own matrix no longer forces those below it; a zone's tree is walked when
  something in it moved; the hidden signature moves are not walked at all; shadow passes use the matrices the picture just made, and the actors'
  pass does not look through the zone. **Whoever moves an object under a zone's root** and leaves it visible calls the builder's `touch` or waits
  up to 30 frames; showing a hidden one is noticed.
- **Shader builds beside the game** (`compilePace.ts`). three builds a program in three stages of 25 to 40 ms and all three fell between the same two
  frames; in a background run each stage now waits for a frame. (The attempt of 2026-12-19 changed `scheduler.yield` for everybody; this
  one is per build, and off as soon as somebody waits for the zone.)
- **Lamps** (`lighting/layout.ts`): a pixel out of a lamp's range, outside its cone or turned away from it skips the lamp. At 22:00 Mirevale went from
  34 to 24 ms and Skyrend from 40 to 26.
- **What stays dear**: a hall fight. Floor and walls are one layer of stone that fills the picture, so there is nothing hidden to skip (flat colour: x0.17 of the
  scene pass; without the hall x0.75; without the ring x0.77). The ring drawn before the floor under it takes 14 % off the GPU's frame (measured, not
  built in: `stage/battleStage.ts`, `renderOrder = -1` on ring and curb). Texture filtering 2 instead of 8 gave about 6 % outdoors: not worth the blur.
  The WebGL 2 fallback gained as much as WebGPU (Mire Route 23.5 to 47.1 fps).
- **`low` on a phone** (`RendererOptions.handheld`, `quality.ts` `HANDHELD_LOW`): shadow maps of 1024 and 512, LOD distances x0.45 instead of x0.6, six tenths of the
  grass carpet. The same shaders. Switched on and off in one page at a phone's size (900,000 pixels) on the Intel UHD: Mirevale 9.2 to 8.6 and 8.2 to 7.3 ms,
  Mire Route 14.0 to 12.6 and 15.2 to 13.7: about a tenth.
- **A clock for the GPU** (`gpuClock.ts`): one frame in six, timestamps on its passes, in buffers made once. The client's governor steers by it.
  It reads the time at least one pass was running (`busyMs`, 2026-12-31). It was the sum of the passes, and an Apple GPU runs them through each other:
  on an M1 Pro the sum said about 100 ms for a frame of 12, so the governor held `medium` at a scale of 0.70 for nothing.
- **Auto quality** (`recommendedQuality`): weak and old families start `low`, families that hold weak and strong cards alike (AMD RDNA, NVIDIA Pascal,
  Apple) start `medium` instead of `high`; the client corrects it from its own measurements.
- **No long step in a zone build** (`zone/builder.ts`, `steps.ts`: a step is never split, so a long one is a frozen frame). What was slow was mostly
  waste. `Parts` pushed every number into growing arrays through temporary geometries and vectors; it writes blocks of doubles now that never move and
  are used again (`Parts.release`). Boxes and beams went through `ExtrudeGeometry` (`bevelledBox` is that geometry to the bit). A prop's
  tiers are merged when somebody asks for one, and halls only ask for lod0. Every scatter point measured its distance to every road; it reads the
  splat's cells (`roadEdge`, `scatterClear`). The geometry digest is worked out for who reads it, which is the tests. Then the yields: a hall's
  thicket and its merges by vertices, water by grid points, scatter points inside a row, verges road by road, neighbours, obstacles and house walls one by one.
  Longest step in ms, before and after (node, minimum of 18 builds on a busy machine): skyrend 314, 9.6; ewa_utopia 132, 9.6; saltmourn 77, 6.0; stormrook 76, 8.8;
  solenne 61, 18; forgewall 60, 4.5; cinderhold 54, 21; mirevale 44, 8.8; marrowdig 42, 19; vesperveil 35, 5.4; mire_route 30, 16; ash_route 25, 11;
  hollow_route 22, 21; deepcut_route 20, 13; tide_route 16, 10; eclipse_shrine 15, 9.1; the_rift 13, 6.5; celestial_spire 13, 4.3; galvan_route 11, 7.1;
  siege_route 6.8, 4.6; umbral_observatory 4.6, 3.4; ascent_route 7.6, 9.6. All but the landmark is under 8 now: the set-piece builders (`cinder.ts`,
  `capital.ts`, `marrow.ts`, ...) are plain functions, one step each, and so is the later `leagueRoom` in Solenne (13).
  The ground (`terrain/mesh.ts`) followed on 2026-12-25: vertices are numbered slots instead of strings in a Map, and a chunk yields inside its rows. All 22
  zones 16.2 s to 5.6 s, the longest step 24 to 2.7 ms (Ewa Utopia's fields 7.4), the same to the bit (`terrain-mesh.test`).
  `zone-steps.test` counts vertices and points between two yields, and holds the shortcuts to three and to the plain loops.

## Companions (2026-12-24, SPEC §10.7.9)

`sprites/creatureTender.ts` over the clip that plays, `CharacterPool.setReach` for the trainer's hand, `FollowerPool.hold` / `setManner` / `startAt` and a
follower that waits for an owner who walks up to it.

- **All 216 rigs already had it.** 200 have a `head`, 160 a second pair of eyes (`happy*`, `shut*`, hidden at a scale of 1e-4), 122 a jointed tail, 62 ears. The 16
  without a head (Glimfin, Dreambud, Glowtent ...) turn their whole body a third as far.
- **Where the head points** is its rotation now over its rotation at rest, applied to +z: no table per species. Pitch is cut at 0.95 rad (at 0.7 a 4 m
  creature looked over its trainer, a 20 cm one at their belt).
- **Taking it off again**: the mixer skips a value that did not change, so the joints' rotation and scale are kept and put back before it steps.
- **The hand** (`touchOf`, once per model, 1 to 4 ms): the median height of the head over its middle, so a horn or an ear does not carry the hand; for a
  creature taller than the reach the front of the body, rather lower than far back. `companions.test` stands a trainer before the shipped bodies
  (`EWA_ALL=1`: all 186 of the Dex, 25 s): the wrist ends 7 cm over the point by design, 95 % within 20 cm, the worst (Shagtusk's shaggy chest) 38.
- `setReach` bends the knees by how low the point is (all the way below 0.3 of the trainer's height) and the back by how far it is.

## The bells of Skyrend (2026-12-24)

- `worldfx/windBells.ts` wears the thrown orbs' material on purpose: same four attributes (position, normal, colour, `ewaGlow`), so poles, bells, socks, lamps and streamers add no program. Only the air
  (streaks, rings, a lamp's card) is one, and it compiles behind the first view.
- The shared `windDir` uniform is left alone. Clouds and grass multiply it with time, so turning it makes them jump; the streamers and streaks integrate a direction of their own on the CPU.
- A lamp's card grows with the distance at night, so eight lamps read as eight stars from the far side of the town. It is not a light and takes none of the budget.

## Wild lives (2026-12-24; client notes under the same heading)

- **`CreatureBillboard.setRigRate(n)`**: a rigged body steps its clips every `n`th frame, by the time and the way of all of them, so it neither
  slows down nor slides. The mixer is most of what a creature costs on the main thread; past 15 m nobody sees the difference.
- **`CharacterPool.setCrouch(id, on)`**: a creeping trainer goes low (`CREEP`: hips 27 % down, back bent, head up). It runs after the mixer,
  over whatever the gait does: the feet are measured first, the root comes down, and two-bone IK puts them back, so they neither sink nor float.
  Sneaking had no look of its own before; the only sign of it was going slower.
- **`SkyShadow`** (`sprites/skyShadow.ts`): the shadow of something long and high, 22 of the pool's own contact decals along a winding line,
  each laid on the ground under it. No program and no material: the actor shadow map does not reach that high, and one more program for nine
  seconds an hour is not worth it.

- Hall sets square a signed value with `pow2`, never `pow(x, 2)`: WGSL leaves `pow` of a negative base undefined, and with it parts of Nyx's shroud and Aurelia's halo were missing on film. `void_glass` is an emissive surface: no ground for a veil laid over it.

## The Champion's room (2026-12-25, not in the SPEC)

`zone/generators/leagueRoom.ts`. The halls are open yards with a wall of 2.4 m; in the League Hall the wood looked over it and the crest on the
banners was a cube of stained glass. The hall goes on above its walls now: hangings and lamps along the Wardens' chambers, and round the last ring
a gallery on three sides under a vault that is open over the ring (the leaders' sets are lit for a sky: battle, `stage/boss`).

- **Nothing touches the floor.** It all hangs in the outer walls' own `Parts`, over the wall everybody else has: no plan, no heightfield, no
  collider, no new surface and no draw more than the walls had. The night of the vault and the red behind the benches are paint on the marble.
- **A tall wall stands while the camera is inside** (`InteriorSystem.setView(yaw, eye)`, `WallRec.h` / `at`): by the yaw alone a gallery sank into
  the ground whenever the view turned past 12 degrees. Behind it, it drops to the kerb like every wall. Ordinary walls go by the yaw as before.
- **The benches are seats for `HallCrowd`** (`ewaStands`, eight stands, up to 160 people): empty while you walk in, full while the Champion fights.
- `sunCrest` is the sun of Ewa in gilt bronze: on the banners, the throne and over it.

### The catch, the small pair and doubles on camera (2026-12-25)

- **The catch is filmed** (`stage/catchFilm.ts`, driven by `BattleCatch`): from the strike the lens has the orb, goes down to the ground with it (the orb turns its face to it), comes closer and darker with every shake and through the breath after the last one. Caught, the orb clicks and the creature steps out of it once more, on its own spot, facing the lens, and stands there until the stage lets go; broken free, the lens is home before the phase ends. It borrows `rig.cine` (which hides the plates), exposure and vignette; the other creatures are hidden while it is close. `effects.shake` off, or a creature over `CATCH_FILM.maxH` (a raid's giant): the same beats in the battle pose. A creature in the orb has no plate (`projectBattler`).
- **Small pairs stand in the middle:** the solver starts at `BATTLE_YAW_MIN` (32°, was 42°), the room between two bodies follows their length (`SEPARATION_ROOM_M`, least 2 m, was 3.2 m), and the lens is lower (`BATTLE_PITCHES` from -9°). `BATTLE_YAW_OFFSET` stays the bearing the ring's open side is laid out for, and the pose before the first solve.
- **Doubles** stand on a diagonal across the picture (`doublesPlace`, `DOUBLES_DIAG_DEG`), not across the battle's axis, where the front one hid its partner. Measured over 500 random fours of the catalogue (`battle-framing.test.ts`): a flat creature is covered for at most 12 % of its box, 90 % of the 3D ones for less than 20 %. `battlerSlot` keeps the old places for the rings of other players' battles.
- `ShotSubject.y`: feet above the ring's centre, for a wild battle on a slope.

## The wild stage (2026-12-24, SPEC §10.7.5 "A wild battle has no ring")

`stage/wildGround.ts` holds what a wild battle does to the ground; `Stage` asks it where a ring would have written its own clearing. The client picks
the spot (`scene/wildSpot.ts`).

- **Same slots, same mask.** A wild battle writes six of the stage's twelve mask slots (`STAGE_COVER_SLOTS`, two more than before; the creature reveal
  gave them up, 13 left): the grass at each fighter, the grass and the tall things on the lens' way, the grass at the lens' own feet, the tall things
  round the centre. No mesh, material or program.
- **Grass at the lens' feet costs the most.** The first version kept it at 42 % there, all of it under the battle
  panel, blades drawn as large as they get. Real client, quality `low`, dynamic resolution off, ring and wild in turn in one battle: 0.3 to 0.8 ms
  dearer than the ring with that grass drawn; without it 22.4 to 22.5 ms against 22.6 on Mire Route and 13.6 to 13.8 against 14.3 on Tide Route.
- **A lunge on a slope** runs along the line between the two (`setPoseAxis(x, z, climb)`), not level into the hill.
- **The spot matters more than the slope.** In the tall grass of the fifteen zones one place in ten could not hold a pair (a trunk or a rock where one stands, a metre
  between the two, a hill under the lens). Within 3 m and four headings there is nearly always one that can; half of all battles do not move at all.
- **Trees before the lens** (`materials/occlusion.ts`): decided in the vertex stage from the instance's foot, handed on as one value. `ewaTree` marks the
  trees' geometry by its name only: a program asks whether it is there and never reads it, so it takes no vertex buffer. `treeInWay` is the same
  rule in JavaScript, for the tests; change both. The great tree is a set piece, so the host eases one flag for it (`stepStand`), with half a metre of slack
  so that a step to and fro does not blink it.

- The finish of a leader's fight (2026-12-25): the winner turns from the fight most of the way to the lens (`BossShotDeps.face`, `setHeading`; a card always faces it), and the second shot stands before the beaten leader, whose head goes down (the `sad` emote), with their hall behind them. Filmed in the rebuilt League Hall: the galleries are in both shots.

## Ewa Utopia, lighter and further (2026-12-25, SPEC §10.5.13, §10.5.14)

- **Why the fine size hardly matters:** from the adventure camera the 512 and the 1024 of a surface cannot be told apart; only the ground within about 3 m of a low (battle)
  camera can. Compared side by side, surface by surface. The fine colour alone, without its normals, adds nothing.
- **Cards first.** Until its picture is there a surface shows its flat colour; for a card (leaves, grass) that is a solid board, so trees arrive as lumps.
- **A picture that did not come** is asked for again after 3 s, then twice as long each time, at most a minute (`againMs`). `preload` resolves after a failed download too, so the stream
  asks the library what the surface shows (`boundTier`); before, a short drop in the connection left a region in flat colours until the player left the zone.
- `UNDRAWN` is checked both ways it matters: nothing on it may be worn, and what is worn by nobody and not on it may not grow past 1.5 MB.
- **The far land's depth:** `vertexNode` folds clip depth to just under 1, so a mesh 600 m away is drawn by a lens that ends at 220 m. The ring of land is wound to be seen
  from inside; the other way round one looks through it at the sky.
- **Glow by the hour:** `MaterialLibrary.setGlow` takes the crystals' and mushroom caps' own light to 0.22 by day and 0.42 at night, in zones with a far land; at
  full strength they were neon in the sun and burnt out to white in the dark.
- **What it costs** (GPU time at `low`, 1440 x 900, nine pairs a view, medians): Utopia's gate +0.3 ms, from 45 m up -0.1 and +0.5 ms, Mire and Ascent Route -0.5 and -0.7 ms;
  single pairs lie up to 4 ms apart. The first version worked its haze and light out per pixel and cost 1.0 ms from 45 m up: they are worked out per corner now, only water
  asks more of a pixel. In the sandbox the game's own GPU clock (`renderer.gpuCost`) runs with `&ts=0` only.
- **The mirror in the lake** (`materials/waterMirror.ts`): the ray is worked out at the corners of the water and the strip goes round a square instead of a circle, so a pixel
  needs no angle; steep water does not look it up. At `low`, fifteen pairs: +0.2 ms from the shore, +0.4 ms with the lake over half the picture (the first version: +0.9).
  To take the sky's reflection away where a mountain stands use `specularIntensityNode`; subtracting a guess of the sky turned the water orange.
- To see a zone without any of it: `scene.getObjectByName('ewa:vista').visible = false`.

## Tracks and fire in the bowls (2026-12-25)

- **Tracks** (`worldfx/tracks.ts`, SPEC §3.32): the prints of the season's roamer, set by the client for its own player (`worldFx.tracks.set`). Low solid
  shapes seated on the ground one by one, one mesh a track, on the thrown orbs' material: no program, no texture, nothing per frame.
- **Fire in the bowls** (`worldfx/braziers.ts`): a bowl was a pale disc. In the halls it holds coal (`themeKit`: `coal_glow` where the town's lamps burn
  glass), and flames of the campfires' particles stand over the six nearest bowls within 26 m, day and night. Whoever builds a bowl notes it on
  its object, `userData.ewaFires`; a hall that is hidden has none.

## Four more towns with a face (2026-12-25, SPEC §10.5.4 as amended)

Cinderhold, Vesperveil, Forgewall and Solenne beside the four of the day before. Render only: no plan, heightfield, walkable mask, door or
warp changed; what a landmark puts on the ground lies inside the solid content already gives it.

- **What was wrong with all four landmarks was their footprint.** Content's solid is 60 % of a set-piece's extent. The caldera's bank (6.2 m)
  and the cathedral's nave (7.7 m) reached far outside it, so a trainer walked into rock and wall; the Great Gate has no solid at all and
  stood on two drums five metres wide. `townscape.test.ts` now holds every lod: what is under 2.3 m is inside the box, or a leg of the gate.
- **Cinderhold** (`cinder.ts` `emberlitt`): the forge as a hearth of lava between four piers, a hood, a stack of 19 m with two bands of limewash,
  a skip that climbs its side; 4,100 names in slate on the hearth. Heat pipes to every house with the street's washing on them, a tram line from
  both gates, ventilators on the ridges, fire mountains behind.
- **Vesperveil** (`vesper.ts` `mediumHouse`): the Medium's house, four storeys that disagree, under a hat of slates whose tip holds the town's
  lantern; two rings of lanterns nobody holds. Cords of paper lanterns and name slips, houses that lean (`BuildingStyle.crooked`, a shear: the
  threshold stays), the Observatory with its lens room lit on the eastern horizon.
- **Forgewall** (`forge.ts` `greatGate`): towers on open steel legs, cogs that turn on both faces of the gatehouse, a hammer that strikes the anvil
  on the roof every nine seconds (`hammerAt(s)`, pure: whoever wants to ring with it asks it with `performance.now() / 1000`). Stepped gables,
  company standards on chains, gatehouses in the town's own wall (`WALL_GATES`), their beam so high that the Great Gate stands in the opening.
- **Solenne** (`capital.ts` `sunTower`): 34 m on a foot of 9: portals, clock storey, belfry, azure dome, the sun turning over it, doves round it.
  Garlands, columns and pediments, a sun in the paving, triumphal arches, and 161 houses with domes and towers on the hills all round (`quarter`).
- **What moves** (`zone/movers.ts`): one mesh each on the library's materials, posed by a pure function of the page's clock, under a group whose
  matrices are written there (the root lies still, `matrices.ts`). No shadow: the sun's shadow map is kept and would hold an old pose.
- **A stack smokes more than a cottage**: `userData.chimney.size` (halves, 1 to 5) rides on whole numbers over the hearth's threshold in `aChimney.w`.
- **Painted on purpose** (`Parts.tint`, `keepTrim`): `repaint` painted a house's cornice and columns with its walls.
- **Coal** (`EMBER`): `coal_glow` is nearly white in the sun; painted down to a deep orange, with lumps lying on it, a brazier is a fire and not a plate.
- **Cloth** (`CLOTH_CUT`): the textures are whole banners and flags on a cord. A cloth of another shape is cut from the strip of plain weave beside the banner's ring and
  between the silk's gaps, upside down, because the wind's weight is uv.y: the edge at the low end keeps still.
- **What hangs on a line** knows two heights (`TownLine.free`, `.high`): a metre of cloth over a rider, a lantern over the lens of whoever walks under it.
- **The street has settings of its own** (`PropStyle.canvas`): `cloth`, `trim` and `wall` also dress the halls and the league. A region of a wild zone does not load a
  set's `dress`.
- **To look at shapes without the GPU**: a zone built in node (`buildZone` with the tests' `mockLibrary`) and drawn by a small z-buffer in JavaScript, bundled
  with esbuild: four views in half a minute while eleven sessions wait for one GPU. Colour, silhouette, what hides what: yes. Light and texture: no.
- **What it costs**, at `low`, 1440 x 900, on the laptop's own GPU: the commit before (`612d413d`) and the town as it is now in one page, shown in turn for thirteen frames each, 40 to 70
  times; the median of the differences between neighbours, in GPU ms of a frame of 17 to 23:

  | | at the arrival | on a road in | on the square |
  |---|---|---|---|
  | Cinderhold | +0.18 | +0.01 | |
  | Vesperveil | -0.19 | 0.00 | |
  | Forgewall | +0.34 | +0.25 | +0.12 |
  | Forgewall, 25 December in the afternoon (6847bc9f) | +0.15 | +0.58 | +0.08 |
  | Solenne | +0.20 | +0.05 | |

  The afternoon's road is the middle of 110 pairs right before the gate; with the earlier series on that spot (+0.25 of 40, +0.98 of 60) it is about +0.6, give or take 0.15, and the wall and the gate are what costs there: a hair
  over the budget, in that one place, in a frame of 24 ms.

  The budget was half a millisecond. Forgewall was over it (+0.6 and +0.9): its wall and round towers were the paving's granite, sampled along three axes, and stood in and behind the new gate. They are
  the gate's painted `stone_wall` now (`WALL_STONE`, `GRANITE`), which takes that surface on things from 40 % of the road's pixels drawn to 8 %. The cogs and the hammer wear one surface each (ten draws
  before, four now), a hanging lantern keeps its cage for the first tier only (two thirds of its triangles, in every town), a portcullis is strips from the second tier on.

## The other landmarks, and stepping aside whole (2026-12-25, SPEC §10.2.4 and §10.5.4 as amended)

A walk through the four towns in the real client, and a look at the set-pieces nobody had looked at.

- **A landmark goes whole or stays whole** (`materials/occlusion.ts`). The fade asked every fragment for itself, so walking round Cinderhold's forge the brick went see-through
  and a band of basalt stayed in the air, and Solenne's tower was a ghost over the player. The builder notes what the landmark is (`root.userData.ewaLandmark`: reach, solid, top),
  the frame hook asks once per frame whether it is in the way (`markInWay`), and one flag takes all of it above its foot. The same for the stall or lamp post nearest to the line
  (`userData.ewaAside`, five numbers each: x, z, radius, reach, height). No attribute, no program more: a box test in the vertex stage. The legs of a landmark
  one walks under are on that list as well (`LANDMARK_LEGS`), each up to the height of what it carries. Three things at a time (`ASIDE_SLOTS`; one until the afternoon:
  under the Great Gate the line runs past two or three legs, and the second stood there with a stump and a top and nothing between). The walls of houses still fade by the pixel.
- **Ground surfaces on things** (`terrainEdge.ts`): only the terrain mesh carries `ewaEdge`; what wears the same surface without it (plinths, bands, boulders) now has the mask of any other prop.
- **The rule for what stands on the ground** is a test over all zones now (`landmark-aside.test.ts`): between 0.45 and 1.7 m, on ground content lets one walk on, less than ten square metres
  of anything. Before: 105 m² at the Eclipse Engine, 76 at the lava bridge, 56 at Skyrend's shrine, 45 at the spire, 41 at the ascent, 38 at the Rift, 32 at Deepcut's arch.
- **The Rift's maw** was a pit of 1.6 m under a ground that is flat: nobody ever saw it. It is a lip now, with the shards pushed out through it.
- **The lava bridge and Galvan's span** are the set-pieces of a crossing content carves (`bridgeSteps` leaves a crossing inside their extent to them) and drew neither deck nor side for it.
  `common.ts` `brinks` finds where the ground beside a road falls away; a parapet stands there and nowhere else.
- **Forgewall's wall towers** stand on mounds wider than they were drawn, so earth stood out of the masonry and cliff boulders grew from it. The towers are battered over the whole mound, the gate's legs
  run into them, and no boulder is seated on a tower (`scatter:cliffs`).
- **Two sessions wrote the same line**: every brazier's flame was burnt twice (`ewaFires`).
- **To compare two versions fairly**: both in one page. The old commit's `loadZone` is bundled beside the new one, the page shows one zone or the other for thirteen frames at a time, and each is compared with
  its neighbours. Two pages one after the other differed by three milliseconds from themselves on this machine; this way the median of forty pairs is good to a tenth.
- **Not looked at**: Mirevale's heart tree, Saltmourn, Stormrook and Marrowdig beyond the ground test; Ewa Utopia's wreck, which is the same as Tide Route's. No walk along the routes in the real client, only the sandbox.

### In at the door (2026-12-25, the walk with the shops in it)

- **A room behind a town's wall**: the wall stands on a ridge of the ground itself. In Forgewall's shop, its healer and two houses (and in three rooms of Stormrook) the lens stood in that ridge,
  so it climbed over it (`clearGround`) and looked down past a slope of mud and through a half dissolved wall. In a room the lens now comes nearer instead: before the first ground that stands
  1.2 m over the floor, never under 4.5 m from the trainer (`ADVENTURE_ROOM`, `DioramaRig.setIndoors`); one step into the room and it is back at its own distance.
- **A lantern before the lens** was a ball of glowing dots: a wall keeps an eighth of its pixels, and an eighth of what shines is not nothing. What glows goes wholly now where a wall fades
  (`occlusionKeep` `'glow'`; those surfaces had a program of their own already).
- **The foot of Forgewall's gate**: the end of the wall's earth stood in teeth against the ashlar. There is a footing over it now, as far out as nobody walks.

## The ring anvil (2026-12-25)

- `worldfx/orbParts.ts` holds what every orb is put together from; `thrownOrb.ts` keeps the ten designs and the pool, `orbRing.ts` a ring somebody made. A made ring shares the gem of the orb's kind, so disposing it must not dispose the gem.
- `RING_KINDS` 12 rings are kept. Whoever poses an orb for a side of a battle passes `ThrownOrbs.rings[side]`; an empty string is the shop's ring.
- Coals and iron are one material with `userData.heat` per object (`ringForge.ts`), the only program this adds; it compiles behind the first view.
- `FollowerPool.hold` takes a `y` for a floor that is not the ground's: the forge floor stands on piles, and the heightfield under it is the bed of the lava.

## The night line (2026-12-25)

- `worldfx/nightLine.ts` adds no program: posts, wires and panes wear the orbs' material, the glow is `WindBells.air`. That material wants `aTint`, `aKind` and `uv`, and a card is `aKind` 1.
- A lamp's glow is a card toward the lens and a card on the ground. By day both are gone; `counts().lamps` says how many are switched on, not how many can be seen.

### A move's matter, and the win (2026-12-25)

- **A move's matter** (`stage/matter.ts`): a damaging move is drawn by its motion style (14, `vfx.ts`) and was only tinted by its type, so Rock Throw, Ice Shard and Mud Shot were one effect in three colours. Each of the 19 types now throws pieces of its own thing, drawn in the fragment: flame, drop, leaf, fork, crystal, fist, bubble, clod, feather, spiral, bug, stone, ghost, claws, gear, heart, shade, planet, burst. One instanced `Sprite` (12 slots of 26), one material, a child of the glow's; solid or glowing per type (premultiplied, as `worldfx/particles.ts`). With matter the style's glow holds back (`VfxSystem.held`), or its white drowned six of them.
- TSL trap: a node that two `If` branches share is worked out inside the first of them and is 0 in the others. Make such values `.toVar()` before the `If`; every shape but the first was a full square until then.
- **The win** (`stage/winShot.ts`): a trainer battle that is won ends on one of five shots of 1.9 s (`round`, `rise`, `pair`, `loser`, `breath`); the client's `battle/winShot.ts` picks, never the same twice running, `breath` when the winner has a quarter of its HP or less.

- **Cards in a staged shot** (`BattleStage.turnCards`): the shots of `rig.cine` go round to the creature's front, and in 2D the player's own is its back sprite. While a shot holds the camera a card shows the side the lens is on, as soon as that picture is compiled (`CreatureBillboard.tryFacing`), and its own side again afterwards. This covers the win, a leader's finish and the signature moves.

## The walk home (2026-12-25)

`worldfx/homeward.ts`, set by the client in Vesperveil only (SPEC §10.7.17). The posts, cords, signs and the hook are one merged draw; every lantern is a mesh that switches between two geometries (`lit`: the pane glows, `out`: it does not) half way through its candle's fade.

- A bell hangs left of the post, glass right of it; what stands goes left, right, and then in front. A new sign needs its own silhouette: they are read at night, from a camera five metres up.
- Not looked at yet: neither the size of the things against a trainer nor the reach of the light on the ground.

## Circles of colour (2026-12-27, SPEC §10.7.18)

Three `passUniform` vec4 beside the wave; an empty one (radius 0) multiplies by one, so there is no branch and no second program. Measured with `measure-frames.mjs --base <before>,<after> --rounds 3 --still` on the Intel laptop at low, Tide Route with
three circles in the picture: GPU p50 28.9 ms before, 28.8 after.

- Creatures, contact decals, ripples, fish and prints read `harvestLook` now. Before, they knew only the zone's level, so in a cutscene's wave a creature kept the old look until the wave had landed.
- The sky follows the camera's focus into a circle (`skyOverCircles`), through the same share the wave uses; both never run at once.
- The light over a spot (`worldfx/recolour.ts`) wears the bells' air material: kind 0 for the beam (soft at its sides and ends), kind 1 for the pool.
- Sandbox: `&circles=x,z,r;x,z,r`, `__ewaSandbox.setCircles([...])`.

## Walking, jogging, running (2026-12-28, SPEC §10.7.7)

- The game is fast for people of 1.6 m: its walk is 4.2 m/s, its run 7. A clip of a slow run sped up to that is a blur of 8 to 12 steps a second. The clips are made for those speeds now: long flights between short stands.
- `Rig.stride` is the one gait clock. `setGait` puts every gait clip at it each frame with `timeScale` 0: never let the mixer move them, or a blend of two gaits crosses the legs.
- `footfalls(slot)` is what dust, prints and step sounds follow; -1 while no gait is drawn (riding, culled, first person), and then `strideFor` counts metres as before.
- Judge a gait at 60 pictures a second in the sandbox (`?demo=people`, `rig.cine` beside them), not from one frame: at 7 m/s a foot stands for about 0.08 s.

## The hatch (2026-12-28, SPEC §10.7.19)

- The set stands 420 m over the trainer, inside a sphere of its own sky: no tree, roof, rain or zone light comes into it, and the zone under it is out of the picture, so the frame is cheaper than the world's. `rig.cine.focus` stays on the ground: shadows, grass and rain keep their place.
- `cinemaKit` exports its helpers (`piece`, `overlay`, `spun`, `ownProgram`) now; a class with uniforms as public fields needs the `UF` / `UV3` annotations, or the declaration build fails (TS4029).
- Too much light hides the shell: heart, shafts and flares are additive and bloom lifts them. Judge a change on the third strike and the first 400 ms of the burst of a rare one, where they all meet.
- The picture after the burst is dark on purpose (`hush`): the white shape needs a dark sky to be read, and the rays then have somewhere to come from.
- The body of what hatches is asked for at the start and compiled during the strikes; `swell` is where it waits.

## Fire that burns (2026-12-30)

The flames on 38 bodies were solid sculpted shapes. They move now (`sprites/creatureFire.ts`): the shape sways and frays at its tips, its heat climbs, and loose licks rise off it and go out.

- `tools/creature-models/src/fire.mjs` says what burns and writes it into the GLB as `_FIRE` (four bytes a vertex); a body with that attribute draws with `BillboardPool.bodyMaterial`, the twin of the one creature material. A body without pays nothing.
- A loose lick is a quad in the creature's own mesh that the vertex stage turns to the camera. It hangs on the bones of the flame it left, so nothing runs on the CPU, and a clip that shrinks a joint takes its licks along: their size follows the length of the skinned normal (`skinScale` is the rig's position step, folded into the inverse binds).
- Cut out, not blended: no sorting, the depth of field and the mask pass treat it as body. Fire casts no shadow and takes no type rim.
- The hue comes from the vertex colour, over-exposed by the heat (`1 - exp(-hue x tone)`): orange runs to yellow, blue to cyan, and a shiny's flames shift with it. Give a flame a saturated middle tone (`tint` in fire.mjs), never a pale one: that burns white.
- Measured in a page of its own at 1280x720, the burning material against the plain one on the same bodies, in turn: 0.0 to 0.25 ms more a frame, the most with Infernomorel filling the screen.
- Not marked on purpose: lava, glowing cracks, lightning, smoke, Solpyre's gold curls, Pyremoth's wings.

## The films of the signature moves (2027-01-01, SPEC §10.7.20)

- How to make one: `stage/films/README.md`. The first was Getsuga; `Film` is what it had in common with the rest.
- Played in the real client (2027-01-01) they had company the sandbox never has: somebody who lives where the ring rose, a wild creature, another player's battle beside this one, a boulder whose middle is outside the sky. `Stage.clearSightline` veils them (`CreatureBillboard.setVeiled`, apart from `setShown`, which is the client's); rocks, trees and grass are cleared `FILM_REACH` beyond the sky, and the ring's terrain pad reaches past it (a slope rose through the film's floor). A transformation uses the same veil. A person's contact decal is laid when they move, so `setHidden(…, bare)` and `setVeiled` lay it again: a hidden crowd left its shadows in the picture.
- The first pictures came out olive: the zone's grade lifts its blacks (the grove's lift is green), and `setDaylight` writes the lift every frame after the stage. `PostUniforms.staged.dark` is the way to take it out.
- Getsuga's moon is placed per shot by a ray from the lens to the sphere (`moonBehind`), so it stands where the shot wants it and keeps its size. Its cut runs like the line of the ink card: change both together. Its held breath stops the shader clocks too (`flow` in `world`).
- `CreatureRigPlayer.drive(name, s)` holds a clip at a time, faded in, and shuts out poses until `drive(null, 0)`. Without it the timeline's `windup` pulls the body out of the clip.
- Look at one: sandbox `?demo=battle&auto=0&mine=<sprite>&foe=…&panel=0`, `await __ewaSandbox.part3.film(fx, side, ms)` builds it and holds it, `sigSeek(ms)` moves it on (walk there in small steps, or beats and particles are missed). `&wild=1` for the open ground.
- Bankai Sever and its effect (`signatures/bankai.ts`) are gone.
- Big Bang (`films/bigbang.ts`, `bigbangKit.ts`): one drawing (`shellOf`, the plates and seams of a shaken ball) makes the dome that falls in and the net that is left of it, so the seams stay where the plates were. The net is a unit ball: scaled to the sky, to a ball between two claws and to a grain, and out again; its threads turn to the lens in the net's own space (`eye`).
- Its new sky begins at `front` 0 and must be multiplied by it: the ragged edge alone is already past the line next to `at`, and a grey cloud hung in the black before the blast.
- The sandbox shows a form without its aura: only the real battle showed the gold light standing in Big Bang's black and burning the ivory body white. Look at a form's film in the game.
- A winged body's width is its wings: an effect that starts "in front of it" goes by the height (`signatures/bigbang.ts` `begin`).
