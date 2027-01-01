# @ewa/content — implementation notes

Deviations from and clarifications of `.design/spec/00-spine.md` §2.3–§2.6, §2.20, §3 made while building the
package. The spec is not edited; each item is a candidate for a `.design/spec/CHANGELOG.md` entry under §50.7.
Numbers below are what `pnpm --filter @ewa/content run validate` prints on 2026-09-20.

## Deviations (spec text vs what is implemented)

**D1 — §3.10 rule 11 (`|Z(zone)| ≤ 16`) is enforced on the overworld subset.** The rule as written cannot hold:
`solenne` hosts the 3 Wardens and the Champion, whose legacy teams (mandated by the task) already contain **20**
distinct species before any table, and `umbral_observatory`'s bible-mandated story teams (`sable_observatory`,
`reeve_observatory`) push its set to 20. `validate.ts` therefore enforces `|table ∪ statics| ≤ 16` (the species a
zone can show in the overworld at once; max is 14 + 2 by construction) and emits the *full* `Z(zone)` =
table ∪ statics ∪ trainers ∪ league in `stats.bindSets` / `dist/content-report.json` `bindSets` for the sprite
planner exactly as §3.10 asks. Full sizes: solenne 26, umbral_observatory 20, every other zone ≤ 16. Battle-only
teams render in the arena, which binds per battle. Resolution belongs to `40-pipelines.md` §40.1.4.

**D2 — `dist/heightfields/<zone>.json` is a compact exact encoding, not raw arrays.** Raw JSON arrays of a
481² field are > 2 MB; base64 Float32 is 1.2 MB per route. The committed form (`encoding: 'q64-delta-varint-b64+rle'`)
stores the 1/64-m height integers row-major, delta-coded, zig-zag varint, base64, and the two masks run-length
encoded. `decodeHeightfield` rebuilds `Float32Array`/`Uint8Array` bit for bit and re-verifies the digest (test
`heightfield.test.ts` and the build script both assert the round trip). Sizes: routes ≈ 305 KB, story ≈ 212 KB,
towns ≈ 137 KB, total 4.5 MB for 21 zones — routes sit at the task's 300 KB guidance rather than under it;
reducing resolution would break §3.11's fixed `step: 0.5`. Heights are quantised to 1/64 m *in the sampler*
(`buildHeightfield`), so the runtime field and the committed file are the same numbers; `-0` is normalised to `+0`
so Float32 bit patterns match.

**D3 — §3.10 rule 6 "all 67 evolution families".** 67 is roster-coverage.md's root count *including* the 10
legendary/mythical singles (57 non-legendary families + 10). `validate` and `RosterReport.families` count roots
with `evolvesFrom === null` (67); `coverage.test.ts` asserts both 67 and 57.

**D4 — §2.3 schema clamps applied to legacy values.** `catchRate` 3..255 forced `galaxion` 2→3, `voltaura` 2→3,
`lumyth` 1→3, `noxmyth` 1→3 (roster-coverage §7 says "catchRate 2–3"; the spine's range wins); `sizeScale`
0.5..2.2 forced `ampmite` 0.45→0.5. Listed in the generated header of `src/data/species.ts`.

**D5 — `rarity: 'epic'` → `'rare'`** for the 13 legacy epic rows (clementar, prismolith, resilithorn, aonred,
voidraith, moblaze, yaschamp, yasprime, pyrothal, flowbot, kygra, raidori, necrogeist), per roster-coverage §15.

**D6 — `archonosis` loses `Abyssal Nova`.** Legacy names a move that has no MOVES row; it is dropped from both
`moves` (3 defaults remain) and `learnableMoves` (rule 2 would otherwise fail). Same handling as core's fixture.

**D7 — `evolvesFrom` is derived from the parents' `evolvesInto`/`splitEvolvesInto`**, not copied: legacy
`lithokrysm` has `evolvesFrom: null` while `pebblit` evolves into it. 12 legacy rows write `evolvesInto: null`
explicitly; null and undefined both mean "no evolution".

**D8 — `src/data/battlePass.ts` is generated**, not hand-authored: 100 rows copied from `battlePass.js` is exactly
the kind of transcription the generator exists for. Level 100's legacy `variantKey: 'dusk', isAlpha: true` on the
zenryu reward have no field in §3.9 `BattlePassReward` and are dropped (the row keeps `creature: { zenryu, 100 }`).

**D9 — 148 encounter slots, not 152.** roster-coverage.md's header claims 152; its own §6 tables sum to 148
(90 route + 17 town + 41 story). The tables are transcribed row for row; the 79-species direct placement and
130/130 closure match the appendix exactly.

**D10 — 19 looks, not 20.** `assets-src/models/quaternius/` holds 19 GLTF stems; `LOOKS` in `src/data/bodies.ts`
is their snake_case (`casual_male`, `old_classy_female`, …). `40-pipelines.md` says 20; the manifest key spelling
should be reconciled against `LOOKS` when the model pipeline lands. Every `NpcDef`/`TrainerDef`/`LeagueTrainer`
`look` and every `BodyDef.look` is validated against `LOOKS`. (Since 2026-12-23 the ids only name kinds of people, 21 of them,
and the pack is gone: "Who wears which face" at the end of this file.)

**D11 — `validate(opts?, tables?)`** takes an optional `{ skipHeightfields }` and an optional override of the six
core tables (`DEFAULT_TABLES`) so mutation tests can inject a dangling move or an unmirrored link without
touching the committed data. The zero-argument call is the §3.10 gate.

## Clarifications (behaviour the spec leaves open)

1. **Heightfield layout.** "value noise + the layout's footprints" is implemented as: 4-octave value-noise fbm with a
   biome amplitude (grove 1.1 m … sky 2.6 m); a kind feature (town plaza r 22 m, story platform r 26 m, route road
   |z| < 7 m flattened to the coarse profile); biome ponds (the `water` mask) each with a 3 m boardwalk strip that is
   both walkable and water; and a flat, dry clearing (r 4 m, blended to 8 m) around every authored coordinate of the
   zone, so `spawn`/npcs/trainers/items/lore/warps are walkable by construction (`heightfield.test.ts` asserts
   `isWalkable` directly on them). Statics and raid hotspots are not in `ZoneDef`, so they are checked with
   `nearestWalkable(h, x, z, 8)`; `voidraxis (0, 84)` and `raid_ascent_pyrothal (0, 104)` sit on the interior
   boundary and snap inward as the CHANGELOG predicts. ~~Prop footprints are render data and are not modelled.~~
   Superseded by R1 below: the zone plan and its footprints are content's now. Terrain walkable ratio
   61.3 % (saltmourn) … 74.4 % (siege_route, deepcut_route); after footprints 56.9 % … 72.5 %.
2. **Water where tables need it.** `validate` adds a check the spec implies: a zone whose table has `medium: 'water'`
   slots must have ≥ 1 water sample and ≥ 1 boardwalk sample (walkable ∧ water), so a water spawn can be engaged
   without HM Surf. Salt-biome towns scale pond radius by 0.6 so the harbour fits beside the plaza.
3. **`NpcDef.when/until` accept badge sugar** (`badge:ember`), as story-bible §6 authors them; `isKnownFlag`
   treats `badge:<BadgeId>` as known. The §11 registry (44 ids + 4 elite/champion + 8 `leg_*` = 49 rows) is data in
   `src/flags.ts`; every flag anywhere in content must be in it.
4. **Story battle trainers** (`sable_mire`, `sable_tide`, `sable_deepcut`, `sable_observatory`,
   `reeve_observatory`, `hollis_siege`, `varn_spire`) are `TrainerDef`s with `rematchDays: null`, placed next to
   the speaking NPC. The server should treat a trainer referenced by a `StoryBeat.battle` as fired by the beat, not
   as a freely re-challengeable overworld trainer (30-server-netcode §30.4.8). 7 battle beats, as the bible's table
   lists (its prose says 8 "plus none in Act I").
5. **League `pre`/`post`.** Gym `post[1]` is the bible's concession line; `pre`/`post` for the Wardens and Zeon are
   authored from §4.5–§4.6. Team `ability`/`heldItem` are `null` (the server projects `species.abilities[0]`).
6. **Zone links** use `n`/`s` for the three story spurs: `vesperveil.n → umbral_observatory`,
   `marrowdig.s → the_rift`, `solenne.n → celestial_spire`; the main chain runs west→east. `eclipse_shrine.e →
   solenne` (legacy). All 21 zones are reachable ignoring gates; the k-th gym town is reachable with k−1 badges.
7. **Learnset levels** follow the §2.3 migration sentence (evenly spaced 5..min(evolvesAt ?? 40, 60), rounded to a
   multiple of 3) rather than the task's approximate "every 4–6 levels"; the same rule core's test fixture uses.
8. **Palette ids** follow the render slice's `<biome>_<zone>` form (`grove_mirevale`, `grove_mire`, …).
9. **`ENCOUNTER_BANDS`** (roster-coverage §5) is exported so the server and tests share the RC-2 bands.
10. **Route trainers** from legacy `world.js` (Eclipse Order acolytes etc.) are re-voiced for the Provision plot;
    teams/levels/rewards are legacy where they existed.
11. **Bible line lengths.** story-bible §9.2 says ≤ 140 characters per line; several §5.3 lines exceed it. Lines are
    transcribed verbatim; the limit is not enforced.
12. **`dist/content-report.json`** stays gitignored (regenerated by `validate`); `.gitignore` carves out only
    `packages/content/dist/heightfields/` so the 21 fields are tracked as §3.10 requires.

## Counts (validate output)

```
species 130 · moves 193 · abilities 25 · items 17 · orbs 10 · consumables 23 · types 19
zones 21 · tables 15 (148 slots) · statics 8 · league 12 · quests 12 · beats 33
events 4 · swarms 7 · raids 8 · battle pass 100 · bodies 14 · flags 49
roster: direct |E| 79 · obtainable 130/130 · families 67 · unobtainable 0
heightfields 21 · min walkable 56.9% (terrain 61.3%; plan footprints stamped, R1)
```

Generator rewrites (also in the generated headers): `Moonblast` `lower_spAtk → lower_atk` (§2.4); no move carried
`weaknessPolicy` after all (the §2.4 note is honoured by code, not needed by data).

## R1 — the zone plan moved into content; footprints in `walkable` (2026-09-30)

Audit recommendation R1 / finding L2-01 (`.design/audits/spec-verification.md`): building and prop footprints existed
only in render's collider, so the server's heightfield let a modified client walk through houses and the spawn
director could place creatures inside them. Closed.

**What moved.** `src/plan.ts` is render's layout, statement for statement: `planLayout` (plaza, roads, tall-grass
patches, clearings, set-piece placement, authored keep-clear points, warp pairs), `planBuildings`, `planLights`
(positions, shadow budget and housing seeds; appearance stays render's), `planProps`, `doorPaths`, `waterBodies`, and
the solid half of the builder's `buildScatter` (interior tree trunks, pond willows, big rocks: the same jittered grids,
`hash2` / `fbm2` noise and acceptance, playable interior only). Same seeds, same rng streams in the same order
(`fork('layout')` / `fork('scatter')` of `createRng(layoutSeed)` via `forkLabelled`, which reproduces render's
labelled fork; buildings / lights / props from three unlabelled forks, as the adapter drew them).

**API.** `zonePlan(zoneId)` (memoised with the field: `getZoneSurface(zoneId)` gives `{ heightfield, plan, footprints }`),
`planZone(zone, base)`, `buildingFootprints(plan)`, `stampFootprints`, `solidContains`, `roadZAt`, `waterBodies`,
`walkableComponent`, `reachableWithin`, and the tables (`SET_PIECE_BY_ZONE`, `SET_PIECE_EXTENT`, `SET_PIECE_LIGHT_SLOTS`,
`BIOME_ROOFS`, `BIOME_LIGHT_GENERATOR`, `BIOME_SOLID_SCATTER`, `PROP_SOLID_RADIUS`, `SOLID_SET_PIECES`, `FENCE_HALF`,
`HEART_TREE_RADIUS`, `MOVER_RADIUS`, `TOWN/ROUTE/STORY_LAYOUT`, `ZONE_LIGHT_CAP`, `HANDOVER_INSET`, `INTERIOR_SIZE`).
`ZonePlan.solids` holds every footprint in render's blocker shapes (`{kind:'rect', x, z, hw, hd, yaw}` /
`{kind:'circle', x, z, r}`, grown by the 0.35 m capsule radius, tagged `source` building / setpiece / prop / housing /
tree / willow / rock); `ZonePlan.doors` gives each building's door and approach strip.

**Stamping.** `buildHeightfield` = terrain (steps 1–5 as before), then `planZone(zone, terrain)`, then
`stampFootprints`: a sample whose centre is strictly inside a solid (render's `blocked` test) becomes `walkable = 0`,
except water samples (open water is unwalkable already; boardwalk piers stay walkable; no footprint covers any water
sample in the 21 zones, so `waterBodies` of the stamped field equal the plan's) and samples inside a door approach —
1.6 m wide, 1.2 m long, starting where the building's own footprint ends (plinth + capsule). Starting it at the plinth
line admitted positions 0.23 m inside a rotated facade (nearest-sample lookup; found by
`server/test/footprints.test.ts`). In the 21 zones no other footprint covers any approach, so the carve is a guarantee,
not a change. The digest is taken after stamping. Cost per zone 9–44 ms in Node (plan + stamp); all 21 in 481 ms in a
Chrome worker.

**Identity proof.** `test/fixtures/r1-pre-move.json` was captured from the render planners, the client adapter and the
zone builder at HEAD 689fd78 before anything moved (regenerated from a `git archive` of that tree after the first raw
capture was overwritten in scratch; counts and digests match the first capture). `test/plan.test.ts` asserts, for all
21 zones: every layout field, the door paths, the buildings (in full), the props, the light positions / shadow flags /
housing seeds, and the ordered list of every collider blocker the builder registered equal content's plan.
`packages/client/test/zoneSpecFor.test.ts` asserts every `ZoneSpec` field except `heightfield` and the new `plan` is
byte-identical to the pre-move adapter output; the 63 old snapshot digests are reproduced exactly by dropping `plan`
and restoring the pre-move field digest (checked once, then the snapshot was re-baselined).
`packages/client/test/footprints.test.ts` builds all 21 zones and asserts the builder's registered footprints are
content's `plan.solids`, in order, with no client-only blockers. Scratch-only checks: the builder's `geometryDigest`
is unchanged for all 21 zones in Node and for mirevale / mire_route in Chrome WebGPU (`ad2ad9d2`, `e2e1597b`), and
before / after sandbox shots of mirevale and mire_route are indistinguishable (< 0.04 % of town pixels differ by
more than 15/255, about 1 % on the routes: foliage sway and TAA jitter).

**Deliberate changes.** (1) Fence runs (garden pickets, route wayside fences) are solid: `FENCE_HALF` 1.865 × 0.065 m
plus capsule (render drew them walk-through; `PROP_BLOCKER.fence` was 0): 5–12 per town, 6 per route, 0 in story
zones. (2) Door approaches (above). (3) Client prediction equals server truth: the builder registers every footprint
with `TerrainCollider.addFootprint` (shape queries only: `blocked()` for SceneDirector's occluder scoring);
`passable()` is `walkable` (plus extra `addBlocker` shapes, none in a built zone).

**Walkable share, terrain → with footprints** (%, validate): mirevale 62.77 → 58.02 · mire_route 73.97 → 70.36 ·
cinderhold 63.01 → 58.82 · ash_route 74.29 → 72.46 · saltmourn 61.28 → 56.94 · tide_route 72.16 → 70.54 ·
stormrook 62.94 → 57.91 · galvan_route 74.03 → 71.65 · marrowdig 63.03 → 58.15 · deepcut_route 74.40 → 72.08 ·
vesperveil 62.75 → 58.49 · hollow_route 74.11 → 71.25 · forgewall 63.11 → 58.20 · siege_route 74.44 → 72.32 ·
skyrend 62.49 → 57.87 · ascent_route 73.72 → 71.48 · solenne 62.94 → 59.07 · eclipse_shrine 69.79 → 67.38 ·
umbral_observatory 69.21 → 66.93 · celestial_spire 69.79 → 67.45 · the_rift 67.71 → 65.16. Footprints: 151–232 per
town, 306–392 per story zone, 347–1035 per route (plus fences).

**Moved points** (rule 9 / 12 snap, now reported in `stats.snapped` / `content-report.json` and printed by the CLI):
`solenne` spawn (−50, 0) → (−50, 0.5), in the road-w lamp post's footprint (the layout keeps actors, items, lore and
warps clear, not the spawn; the room already snaps the spawn with `nearestWalkable`); `galvan_route` static `voltaura`
(92, −40) → (92, −39.5), in a big rock; unchanged boundary cases `ascent_route` raid (0, 104) → (0, 103.5) and
`the_rift` `voidraxis` (0, 84) → (0, 83.5). Every npc, trainer, item, lore tablet and warp end stays walkable.

**Validate additions (rule 12).** Reachability: a 4-neighbour flood fill from the spawn's snapped sample over
`walkable`; every npc / trainer / item / lore / warp end / static within 3 m, raid hotspot within 8 m, the league door
(0, −26) within 4 m (towns with a gym, and solenne), every building's door approach and every link's 6 m handover band
must contain a reached sample. All 21 zones pass (the walkable set is one component in every zone). `validate-cli` now
also writes `dist/heightfields/<zone>.json` (§3.10 says validate emits them; the separate `heightfields` script still
works). Files: 4.7 MB (was 4.5 MB).

**Findings.** (a) Warp huts are never placed: `planBuildings` puts the hut's door on the warp marker, and the marker is
itself an authored point that the 2.5 m clearance refuses, so saltmourn's harbourmaster hut, solenne's league hall and
umbral_observatory's stair have no building (behaviour kept; the seed draw is kept so nothing else moves). (b)
Determinism: the plan uses `Math.sin / cos / atan2 / hypot / pow` (render's arithmetic), so §3.11's "integer /
`Math.fround` arithmetic only" no longer holds for `buildHeightfield`. V8's software implementations make Node and
Chrome agree (the M0 browser check passes, 21/21); an engine with a different libm (JavaScriptCore) could differ in the
last ulp and, at worst, flip a boundary sample. Clients on such engines should load the committed
`dist/heightfields/*.json` (or the plan's inputs could be quantised): a decision for the SPEC owner. (c)
`packages/server/test/movement.test.ts`'s thin-wall case was vacuous on mire_route (no thin wall existed); fences and
posts provide one now, and its `dtMs` was raised so the step stays inside the speed cap.

**Left.** `packages/client/src/harness/anchors.ts` (the capture harness) still calls render's deprecated `planLayout`;
render keeps that planner (asserted equal to content's plan in render's `zone-layout.test.ts` and the client's
`zoneSpecFor.test.ts`) until the harness reads `layoutOf(spec)`; then it can be deleted. `resolveMove` still has no
`surf` argument (L2-05, render's).

### Proposed CHANGELOG entries (not applied: the SPEC is being edited elsewhere)

1. **§3.11 Heightfield.** Replace the "Open gap — building and prop footprints" paragraph with: "`buildHeightfield`
   builds the terrain (noise, kind feature, ponds, authored-point clearings; margin, slope and open water unwalkable),
   lays out the zone plan on it (`planZone`) and stamps every plan footprint `walkable = 0`: a sample is stamped when
   its centre lies strictly inside a solid (circle `d² < r²`; rect `|lx| < hw ∧ |lz| < hd` in its yawed frame), except
   water samples and samples inside a door approach. The digest is taken after stamping." Amend the determinism
   sentence: "The plan uses `Math.sin/cos/atan2/hypot/pow`; V8 (Node, Chrome) is bit-identical and §50.4.2 checks it;
   other engines load `dist/heightfields`." Add the plan API to the verbatim block: `zonePlan`, `planZone`,
   `getZoneSurface`, `buildingFootprints`, `stampFootprints`, `solidContains`, `ZonePlan`, `PlanSolid`, `DoorApproach`
   (shapes grown by the 0.35 m capsule radius, so `walkable` means "where a player's centre may stand").
2. **§3.10 rule 12.** "… `spawn` and every authored coordinate are walkable after snapping (each snapped point is
   reported with its cause); from the spawn, a 4-neighbour flood fill over `walkable` reaches every npc / trainer /
   item / lore / warp end / static within 3 m, raid hotspot within 8 m, the league door within 4 m, every building's
   door approach and every link's handover band." And: validate writes `dist/heightfields/<zoneId>.json`.
3. **§10.5.1 `ZoneSpec`** gains `readonly plan: ZonePlanData` (content's layout: plaza, roads, door paths, road
   meander, tall-grass patches, clearings, set-piece placement, keep-clear points, warp pairs).
4. **§10.5.5 Layout.** "The layout is content's (`zonePlan`); the builder reads `spec.plan` (`layoutOf`) and plans
   nothing. Building and prop footprints ARE in content's `walkable`; the builder registers their shapes with
   `TerrainCollider.addFootprint` for shape queries." (Reverts the 2026-09-25 amendment.)
5. **§10.6.1 / §10.6.2.** `addFootprint(b)` (shape only; `blocked()` sees it, `passable()` does not) beside
   `addBlocker(b)` (an extra client-only obstacle; both see it); `passable = walkable (∨ surf ∧ water) ∧ ¬extra
   blocker`; delete "the reverse is the open footprint gap of spine §3.11": prediction and validation sample the same
   bits.
6. **§20.4.4 adapter.** `spec.buildings` / `props` / `plan` = `zonePlan(zone.id)`; `spec.lights` = render
   `lightsFromPlan(plan.lights, biome, setPiece, type)`; `SET_PIECE_BY_ZONE` is content's.
7. **§30.3 Spawn director, "Footprints".** "Position acceptance samples the stamped heightfield, so a spawn never lands
   inside a footprint (`server/test/footprints.test.ts`)." §30.2.4 needs no change (movement into a house is refused
   as `unwalkable`).
8. **Audit table.** L2-01 / R1: closed.
9. **Render prop table.** Fences are solid (`FENCE_FOOTPRINT` 1.865 × 0.065 m plus capsule).

## Phase A — interiors (2026-10-06)

- **Pockets are a layer after the plan.** `planInteriors(zone, plan, base)` runs after `planZone` and never touches
  `ZoneDef.npcs/trainers/warps` or the plan's rng streams, so `r1-pre-move.json` holds for every zone but Solenne.
  Scatter solids (tree / willow / rock) whose shape falls in a pocket footprint are dropped from the stamp
  (`interiorPlan.droppedSolids`); `plan.solids` itself is unchanged, so render must drop them too.
- **Placement grid.** A 1 m lattice with a summed-area table of blocked cells (buildings + 2.5 m, roads and door paths
  + 1.5 m, the plaza + 2 m, water bodies + 3 m, the set-piece + 2 m, authored points / spawn / statics / raid hotspots
  + 3 m, props + 2 m, lights + 1.5 m, other solids + 1 m, linked edges 9 m). Candidates run outermost ring first, then
  by angle; the biggest halls go first. Tall-grass patches are blocked in a first pass and allowed in a second, lazily
  built pass (Saltmourn's gym hall needs it: its north band is cut by a pond and a patch, its east/west sides are
  linked). The 9 m linked-edge clearance keeps the handover arrival line (6.5 m) from snapping into a hall.
- **Floor height** = mean terrain height over the floor, quantised to 1/64; a 2 m screen band blends back to the
  terrain; the slope test re-runs one ring outside the screen (only ever turning samples unwalkable).
- **Solenne.** The league hall stands in the gym slot (door (0, −26), id `solenne.league`, kind 'gym'). The stale
  `solenne.league_hall` warp (to an unbuilt sub-area at (30, 44)) is removed. Comptroller Varn and Bursar Quill
  stood at (0, −30) / (6, −34), inside the new hall's footprint; they now flank its door at (±3.5, −22.5) beside
  the Public Ledger lectern. The hall's front stays 2 m from the lectern (0, −24), so the clearance loop falls back
  to the full 14 × 12 size, as the gym towns' halls do.
- **Gym trainers** fight with the leader's own non-legendary species a few levels under the leader's lowest, so no
  gym adds species to its zone's bind set.
- **Walker.** `walkInterior` BFSes the stamped field (4-neighbour, inside the pocket) with closed gates' solids as
  blockers, beats trainers / uses switches within 3 m (leaders 4 m) until a fixpoint. Interaction ranges ignore walls
  (as the server's do), so every switch carries `requires` for the gates that guard it — the puzzles are enforced by
  flags, not geometry alone.

## Phase B7 — league mid-battle lines (2026-10-06)

`LeagueTrainer.mid?: { halfHp, lastStand }` (types + `LeagueTrainerSchema`: each non-empty, ≤ `MID_LINE_MAX` 140 chars,
exported) with new lines for all 12 league trainers in their voices (`pre` / `post`). Presentation only — the server never
reads them; the client banners `halfHp` when the team's total HP first drops to half and `lastStand` when the last
creature enters. The lines name no creature: the replacement order is the battle AI's, not the team list's.
`test/league-mid.test.ts` pins all 12, the length cap, uniqueness and the schema refusal. Not in the SPEC (§3.3 lists
no such field) — a CHANGELOG entry is owed when the spec is next amended.

## Phase C3 — world map cells and visited flags (2026-10-06)

- **`zoneMapPositions()`** (`src/worldMap.ts`): every zone's map cell, computed — not authored — by a BFS over the
  4-neighbour `links` from `ZONE_ORDER[0]` (Mirevale at the west edge), n-e-s-w order, `e` = +x, `n` = −y (the same
  orientation as the handover vectors, n = −z). It throws on a clash or an unreachable zone. The committed world lays
  out as an 18 × 3 strip: the main road on the middle row, The Rift south of Marrowdig, the Umbral Observatory north of
  Vesperveil, the Celestial Spire north of Solenne. Also `zoneMapSize()`, `computeMapPositions(zones)`, `MAP_STEP`. No
  zone data changed (layout seeds, npcs, trainers and warps untouched), so no heightfield or layout moved.
- **`visited:<ZoneId>`** (`flags.ts`): `visitedFlag(id)`, `VISITED_PREFIX`, `VISITED_FLAGS` (exactly 21). `isKnownFlag`
  accepts them like the badge sugar (the registry stays the §11 story list); validate's need resolution treats them as
  settable (the server writes them on join).
- Tests: `test/worldMap.test.ts` (every zone placed, cells unique, linked zones adjacent in the link direction, the three
  branches off the road, refusal of a broken layout, the 21 visited flags known and nothing else with the prefix,
  validate green).

## Phase D1–D3 — story grants, TMs + tutors, evolution stones (2026-10-06)

- **Where the data lives.** `data/items.ts` / `data/consumables.ts` stay the generated legacy tables (17 / 23 rows; the
  counts tests and validate's `ITEMS.length` rule are unchanged). The Phase D items are hand-authored in
  `data/progressionItems.ts`: `KEY_ITEMS` (`old_rod` + one TM per `TM_MOVES`, id `tm:<Move id>`, name `TMnn <Move>`,
  priced by power 2000 / 2500 / 3500 / 5000) and `EVOLUTION_STONES` (six consumables, 3000 / 1500). The ContentIndex's
  `item()` resolves both; `ContentTables` gained optional `keyItems` / `stones` (default the committed tables).
- **D1 grants.** `StoryBeat.grant?` (schema: record of id → positive int). Grants: `bloom_after` HM Cut,
  `drowned_harbour` Old Rod (Maren speaks this beat as harbourmaster; `current_after` is his gym voice), `current_after`
  HM Surf, `fault_after` HM Strength. Each granting beat got one stage-direction `after` line announcing the gift.
  Validate: grant items exist; a grant is a source for the "obtainable" checks below.
- **D2 learnability** (`canLearnMachineMove`): Normal-type move, or a move sharing a type with the species, or one already
  in the species' level learnset. One rule for TMs and tutors; no per-species compatibility table.
- **D2 tutors.** `NpcDef.tutor?` (schema: optional non-empty id list). The zones.ts `npc()` helper only writes the key
  when given, so every other NPC record is unchanged; x/z are untouched, so `plan.test` / heightfield digests hold.
  Tutors: `vesperveil.lantern_maker` (Shadow Sneak, Spectral Burn, Night Slash, Endeavor) and `skyrend.roost_keeper`
  (Brave Bird, Sky Pierce, Dragon Rush, Double Edge), each with one new line naming the fee. `MOVE_TUTOR_PRICE` 3000.
- **Shops.** `PROGRESSION_STOCK` (TMs from Saltmourn, stones from Stormrook, Solenne sells all six) is appended to the
  town stock in zones.ts. Three quest rewards gained a TM (q05 Cross Poison — sold nowhere else, q06 Giga Drain,
  q07 Shadow Ball).
- **D3 families.** `data/evolutions.ts` `STONE_AND_TRADE_EVOLUTIONS` (9): embrock / flampling → ember_stone, stormchick
  → storm_stone, mossling → tide_stone, seedrift → verdant_stone, berkest → moon_stone, hexroach → dusk_stone, glowtent /
  resilith → trade. Chosen with no member in any league team or in `packages/server/test/fixtures/progression/*.json`
  (the walker's parties and boxes). `species.ts` was edited in place and `scripts/migrate-legacy.ts` applies the same
  table (keeping the legacy level for learnset spacing), so a regeneration reproduces it; `test/progression-items.test.ts`
  asserts species.ts equals the table.
- **Roster.** `childrenOf` = core `evolutionChildren`; new `evolveLevelOf` (0 for item / trade) replaces the
  `evolution?.atLevel` reads (RC-5 / RC-9); `AcquisitionPath` gains `{ kind: 'item', from, item }` / `{ kind: 'trade',
  from }`. Coverage stays 130/130, 79 directly placed, 67 families.
- **Validate (new block).** Grant items exist; every TM move exists, is unique, has a priced key item and is sold or
  rewarded somewhere; key items are `slot: 'key'` without hooks; every stone is used by some `item` evolution and is sold
  / found / rewarded somewhere (else its species would be unobtainable); an `item` evolution names a stone; tutors stand
  in towns and teach real moves; a shop never lists an unpriced key item.
- `TRADE_EVOLVE_RIBBON = 'trade_evolve'` is exported here so server and client share the marker.
- Tests: `test/progression-items.test.ts` (12); `test/coverage.test.ts` children/atLevel updated for the new kinds plus
  two path assertions.

## Phase D5 — achievements (2026-10-06)

- `QuestDef.kind?: 'story' | 'achievement'` (absent = story). Objective kinds added: `dexCaught { count }` and
  `loginStreak { days }` (absolute on the server), `catchTier { tier: 'alpha' | 'shiny', count }`, `completeTrades { count }`,
  `clearRaids { count }`. Schema + types updated.
- `data/achievements.ts`: 30 `ACHIEVEMENTS` (dex 10/30/60/90/130, catches 1/10/50/200, alpha, shiny, wins 10/100/500,
  trainer 50, PvP 1/25, all 8 badges, all 12 league trainers, champion, all 8 statics, trades 1/10/50, raids 1/10/50,
  streaks 7/30/100). Appended to `QUESTS` (so the server's quest path and `/quests/claim` need no change); `zoneId`
  'mirevale' (a required field with no meaning here), `act` a rough tier. Exports `ACHIEVEMENTS`, `ACHIEVEMENT_IDS`,
  `isAchievement`, `STORY_QUESTS` (index.ts; QUESTS without the achievements — defined in index to avoid an import cycle).
- validate: an achievement must have giver null, no requires, money/item rewards only; `dexCaught` ≤ species count.
- Tests: `test/achievements.test.ts` (4); `test/counts.test.ts` now checks 12 story + 30 achievements.

## Phase D6 — doubles (2026-10-06)

- `TrainerDef.doubles?: true` / `LeagueTrainer.doubles?: true` (schema `z.literal(true).optional()`; validate: a doubles
  row needs a team of 2+). Authored: `draco_gym`, `aurelia`, and five Act II/III route trainers (`galvan_route.rocker`,
  `deepcut_route.digger`, `hollow_route.medium`, `siege_route.engineer`, `ascent_route.tamer`) via a `doubles(tr(…))`
  wrapper in `data/zones.ts` (x/z untouched, so no layout / heightfield digest moves). None is a story trainer and none is
  a gate. Pairs of trainers fighting together were not done (single trainers with `doubles: true` only).
- `data/spreadMoves.ts`: `SPREAD_MOVES` (16 curated ids) laid over the generated `data/moves.ts` (which has no reach);
  `MOVES` exported from there, so `MOVES[i] === contentIndex.move(id)` still holds. `MoveDefSchema.spread?`; validate:
  every listed id is a foe-targeted MOVES row carrying that spread.

## Phase D8–D11 — world systems (2026-10-06)

- **Water slots (D8).** mire_route gains `mossling` (day, uncommon, water) and `mudbub` (night, uncommon, water), skyrend
  `tidalfang` (any, rare, water), umbral_observatory `wraithtide` (night, rare, water). All four species were already
  placed elsewhere, so `directlyPlaced` stays 79, obtainable 130, families 67; RC rules hold (uncommon weight 5,
  Ghost at night, no duplicate `species|time|tier` key, ≤ 16 slots). Every non-lava zone with a table and open water
  now has ≥ 1 water slot (what the Old Rod rolls); ash_route (lava) has none on purpose.
- **Obstacles (D10).** `ObstacleDef` / `ZoneDef.obstacles?` (schema + validate), data in `data/obstacles.ts` merged into
  `ZONES` (`BASE_ZONES.map`, so no zone literal changed). `obstacles.ts`: radii (tree 0.7, boulder 0.95) + 0.35 m
  capsule, `OBSTACLE_HM`, `OBSTACLE_TYPES` (Cut: Grass/Bug/Steel/Dark; Strength: Fighting/Rock/Ground/Steel — decided
  here), `obstacleFlag`, `obstacleRefusal(Text)`, `stampObstacles`. `buildZoneSurface` stamps them LAST (after
  `stampInteriors`) on still-walkable samples and keeps `ZoneSurface.obstacleCells` (sample → id); `obstacleAt(h, x, z)`
  reads it (null for a synthetic field of a zone without obstacles). Obstacles are NOT authored points: neither
  `plan.ts` nor `heightfield.ts` `authoredPoints` read them (the r1 fixture test is green). Positions were picked by a
  scratch scan: walkable disc + 1 m, in the spawn's component, ≥ 12 m from every authored point and from the progression
  walker's saved positions, |z| ≥ 16 on routes (off the road), ≥ 18 m inside the playable edge.
- **Heightfields changed:** `mire_route`, `tide_route`, `deepcut_route`, `hollow_route`, `ascent_route` (the stamps only;
  every other zone is byte-identical — `stampObstacles` is a no-op without obstacles). `dist/heightfields` rebuilt.
- **Bicycle (D11).** `bike` key item (`BIKE_ITEM`, `BIKE_PRICE` 30 000) in `buildKeyItems`, sold in Saltmourn
  (`PROGRESSION_STOCK.saltmourn` first). No beat grants it, nothing needs it.
- Tests: `test/encounters.test.ts` (8). `test/plan.test.ts`: the outside-towns stamp count now adds
  `obstacleCells.size` (the obstacle stamp runs after the footprints).

## Phase D14 — post-game (2026-10-06)

- **League rematches.** `LEAGUE_REMATCH` (`data/league.ts`): one row per `LEAGUE` entry — the trainer's type flavour at
  Lv 65–75 (originals evolved, a few new faces, the ace last), `pre` / `post` lines in each voice, reward
  `round(reward × 1.5)`. A legendary appears only where the original team carries it (Sylvane glacinid, Veil bankaiser,
  Aurelia voltaura, Kirei galaxion, Zeon zenryu). `POSTGAME_FLAG = 'champion:zeon:beaten'`,
  `LEAGUE_REMATCH_COOLDOWN_DAYS = 1`, `leagueRematchFlag(id)` = `league:<id>:rematchAt` (server bookkeeping, not in the §11
  registry — like `trainer:<id>:beaten`; nothing in content reads it). Accessor `leagueRematch(id)`.
- **Battle tower** (rebuilt 2026-12-25, SPEC §3.3 and §30.4.9). `data/tower.ts`: five floors of four fights, the week's draw of rules
  (`towerRule`), a keeper per rule (`TOWER_KEEPERS`, `towerKeeperTeam`), the climbers' bands (`TOWER.floorPools`), what a floor pays
  (`TOWER_REWARDS`) and the title. `TOWER.pools`, the four old bands, stay as they were: the arena's training, the daily challenge
  (its puzzle is seeded from them) and `dreamriftSim` draw from them, so tuning the tower moves none of those.
- **Attendant.** `InteriorNpcRole` gains `tower`; the league hall foyer (`leagueHall`) gains `${building}.tower` at
  (−6.5, half − 5), beside the nurse. An interior NPC on purpose: a `ZoneDef` NPC would feed Solenne's layout RNG (plan,
  r1 fixture, heightfield). Interior NPCs stamp nothing — every digest and heightfield is unchanged.
- **validate.ts:** rematch rows (one per league id, levels, ×1.5, legendary rule, nickname ≤ 16, abilities / items),
  tower pools (≥ 6, known, non-legendary), set-reward items. Still 130/130, 67 families. The bind-set cap is unchanged
  (rematch / tower teams are battle-only).
- Tests: `test/postgame.test.ts` (3).

## Phase E5 — the §50.4.2 test files (2026-10-06)

- `test/statics.test.ts`: the 8 rows are the 8 non-mythical legendaries. Each `when` resolves (badge id, or a flag
  set by a beat / quest / league row, registered in §11). `galaxion.when === 'flag:ledger_read'`. Each static and
  each raid hotspot snaps with `nearestWalkable(h, x, z, 8)`, the server's and client's placement, to a walkable
  sample inside `playableBounds`. The two boundary authors, `voidraxis (0, 84)` and `raid_ascent_pyrothal (0, 104)`,
  snap strictly inward.
- `test/families.test.ts`:
  - exactly 67 trees rooted at `evolvesFrom === null`, every species in exactly one tree, no cycle or merge
  - `into` ⇔ `evolvesFrom` agree both ways
  - every root is directly obtainable (wild / swarm / raid / static / quest / battle pass / the three register
    starters, pinned in the test because content cannot import protocol), and the closure under `into` is all 130
  - the one split (`darkone`) carries its null branch last
- `test/league.test.ts`:
  - 8 gyms `verdant_gym … draco_gym` with `BADGE_ORDER` badges in towns in `ZONE_ORDER` order; `BADGES` agrees
  - elite `veil / aurelia / kirei`, one champion `zeon`, all in solenne
  - gym levels non-decreasing (lowest and highest)
  - every league / rematch species, ability (and species-legal) and held item resolves
- `test/encounters.test.ts` (extended, not duplicated) gains the base §50.4.2 block:
  - 15 tables wired to their zones; level ranges and weights
  - RC-9 on the 4 story tables (band, Ghost / Dark night-only)
  - ≤ 16 slots / ≤ 14 species; `|O(zone)| ≤ 16` with `Z(zone)` ⊆ `bindSets`
  - medium omitted on land; water zones have water samples
  - `ALPHA_CHANCE` / `VARIANT_CHANCE`
  - a 100 000-roll seeded sample of `mire_route` (the spawn director's weighted pick) within ±1.5 pp of every slot
- No content defects were found.

## Town arrival point (2026-10-06)

- **Problem** (M3 render audit §1, M3-all-2): eight of the nine towns put `ZoneDef.spawn` on the west road at
  `(−50, 0)` (`saltmourn` `(−50, −6)`), 50 m from the plaza, so fast travel, the escape rope, a fallback join and the
  harness's `spawn-noon` shot all landed with nothing of the town in frame. `spawn` cannot move: `heightfield.ts`
  `authoredPoints` includes it, so it seeds a clearing and keeps ponds off it; moving it reshuffles ponds → roads →
  buildings → interiors → `r1-pre-move.json` and the walker's recorded legs.
- **`src/arrival.ts`**: `arrivalPoint(zoneId)` (memoised) / `arrivalPointFor(zone, surface)` →
  `{ zoneId, x, z, angle, rule }`. Mirevale and every non-town: the spawn (`rule: 'spawn'`; Mirevale faces the plaza
  centre, −π; others angle 0). Other towns: the first candidate on the ring `plaza.r − 3` = 11 m, at
  `0°, ±30°, ±60°, … 180°` from +z (due south first: the default camera, rig heading 0, looks ≈ −z across the plaza
  at the set-piece and the gym), snapped to its nearest sample (else `nearestWalkable` 2 m), accepted when the sample
  and its 8 neighbours are walkable and in the spawn's 4-neighbour component, it is inside the plaza, outside every
  pocket footprint and plan solid and ≥ 1 m outside the set-piece's keep-clear extent, and ≥ `ARRIVAL_CLEARANCE_M`
  2.5 m from every authored point (spawn, npcs, trainers, items, lore, warps + targets, pocket door warps, statics,
  raid hotspots, obstacles). `angle` = `atan2(dx, dz)` toward the plaza centre, wrapped to [−π, π).
- It is **not** an authored point: nothing in the layout keeps it clear, so every heightfield digest, the zone plans
  and the R1 fixture are unchanged (validate prints the same digests).
- Shipped (the `(0, 11)` candidate is blocked by the market stall at ≈ `(−2, 9.5)` and its crates / barrels in six towns):

  | town | arrival | rule | angle |
  |---|---|---|---|
  | mirevale | (0, 6) | spawn | −π |
  | stormrook, marrowdig | (0, 11) | plaza ring 0° | −π |
  | cinderhold, saltmourn, vesperveil, forgewall, skyrend, solenne | (5.5, 9.5) | plaza ring 30° | −2.6168 |

- `validate` rule 12: every zone's arrival point is walkable and in the spawn's walkable component (a town with no
  usable candidate is reported, not thrown). Tests: `test/arrival.test.ts`.

## Post-legacy species: hollowmane #131 (2026-10-08)

- **Source**: `.design/additions/species.js` (`EWAMON_SPECIES_ADDITIONS`, the legacy `EWAMON_SPECIES` row shape).
  `scripts/migrate-legacy.ts` appends those rows after the legacy ones, so dex numbers continue at 131 and the legacy
  rules (learnset spacing, clamps, sprite ids) apply unchanged. `ewamon.js` stays a verbatim copy of the old game:
  core's test content reads only it, so both fuzz digest files are byte-identical. Append new species at the end of
  the additions file; never reorder (dex = insertion order).
- **hollowmane**: Ghost/Fighting, single stage, rare, 98 / 134 / 84 / 122, catch rate 6, sizeScale 1.25,
  abilities Hustle / Guts (the first species to carry either), role Physical Attacker. Defaults Shadow Sneak,
  Night Slash, Low Kick, Phantom Strike; learns Bulk Up 6, Sucker Punch 15, Crunch 24, Close Combat 30,
  Poltergeist 39. Inspired by White (Bleach TYBW): the bone mask, the white mane, the red core in the chest.
- **Obtainable**: `enc_the_rift` `night rare 2` L57–60 (Ghost → night-only, RC rules; the_rift had 12 slots / 12 species,
  now 13). Directly placed 79 → 80, obtainable 131, families 68 (58 non-legendary).
- **Counts**: `validate.ts` rule 3 (131) and the family count (68), `schema.ts` `dexNumber ≤ 131`; the dex achievement
  keeps its persisted id `ach_dex_130` and targets the whole dex (131).
- **Layout**: encounter slots do not feed the zone layout RNG; every heightfield digest and `r1-pre-move.json` are unchanged.
- **Rage Form** (`battleForm`, core `BattleFormDef`; generator `migrateBattleForm`, schema `BattleFormDefSchema`): below
  50 % hp, once per battle — base Atk 162 / Def 66 / Spd 150 (max hp kept), sheds its negative stages, every foe on the
  field −1 Attack. Sprite ids `hollowmane_rage_front|back`; the sprite pipeline ships the art as `hollowmane_rage`.

## Post-legacy species: dustcub #132 → badlander #133 (2026-10-08)

- An outlaw line inspired by Arthur Morgan (Red Dead Redemption 2): a cowboy badger cub and the drifter it grows into.
  Same source and generator path as hollowmane (`.design/additions/species.js`, appended after it).
- **dustcub**: Ground, uncommon, 68 / 70 / 58 / 52, catch rate 90, sizeScale 0.78, abilities Sand Veil / Guts, role
  Physical Attacker. Defaults Tackle, Sand Attack, Mud-Slap, Dark Lasso; learns Bite 6, Howl 9, Bulldoze 15,
  Night Slash 21, Sucker Punch 24, Crunch 30. Evolves at 30.
- **badlander**: Ground/Dark, rare, 104 / 118 / 88 / 74, catch rate 30, sizeScale 1.1, abilities Intimidate / Guts,
  role Physical Attacker. Defaults Dark Lasso, Night Slash, Bulldoze, Sucker Punch; learns Howl 6, Bite 9, Slash 15,
  Crunch 21, Sand Tomb 24, Earthquake 30, Double Edge 36, Close Combat 39. Only moves and abilities that already
  existed: MOVES stays 193, ABILITIES 25.
- **Obtainable**: `enc_deepcut_route` (the canyon, which already has the cowboy trainers) `any uncommon 5` L20–24
  (RC-3 fixes route uncommon weight at 5); badlander by evolution. Directly placed 80 → 81, obtainable 133,
  families 69 (59 non-legendary). Deepcut's table is 13 slots / weight 61.
- **Counts**: `validate.ts` rule 3 (133), families (69), `schema.ts` `dexNumber ≤ 133`; `ach_dex_130` targets 133.
- **Layout**: encounter slots do not feed the zone layout RNG; heightfield digests and `r1-pre-move.json` unchanged.
- **Hollow Crescent** (2026-10-08): the Rage Form's signature move (`battleForm.signatureMove`: Night Slash → Hollow
  Crescent; Ghost 110, 95 %, 5 PP, high critical-hit ratio), from `.design/additions/moves.js` (the generator merges it
  into the legacy moves: 194). The learnset now ends with Night Slash at L39 so every wild hollowmane (L57–60, last four
  level-up moves) knows it; defaults Shadow Sneak / Low Kick / Phantom Strike / Bulk Up. `validate.ts`: a signature move
  exists, replaces a move the species learns, is learned by no species and is not a spread move.
- **Hollow Crescent** (2026-10-08): the Rage Form's signature move (`battleForm.signatureMove`: Night Slash → Hollow
  Crescent; Ghost 110, 95 %, 5 PP, high critical-hit ratio), from `.design/additions/moves.js` (the generator merges it
  into the legacy moves: 194). The learnset now ends with Night Slash at L39 so every wild hollowmane (L57–60, last four
  level-up moves) knows it; defaults Shadow Sneak / Low Kick / Phantom Strike / Bulk Up. `validate.ts`: a signature move
  exists, replaces a move the species learns, is learned by no species and is not a spread move.

## Post-legacy species: veilpup #134 → hollowolf #135 (2026-10-08)

- A blindfolded wolf line inspired by Gojo Satoru (Jujutsu Kaisen): a cocky pup and the untouchable sorcerer it grows
  into (Infinity, the red and blue sparks, Hollow Purple). Same source and generator path as hollowmane and dustcub
  (`.design/additions/species.js`, appended after badlander).
- **veilpup**: Psychic, rare, 64 / 60 / 56 / 84, catch rate 45, sizeScale 0.8, abilities Keen Eye / Competitive, role
  Special Attacker. Defaults Quick Attack, Confusion, Bite, Calm Mind; learns Psych Wave 6, Extrasensory 15,
  Starfall 24, Mind Crush 33, Future Sight 42. Evolves at 42.
- **hollowolf**: Psychic/Cosmic, rare, 90 / 122 / 80 / 126, catch rate 25, sizeScale 1.2, abilities Levitate / Keen Eye,
  role Special Attacker. Defaults Extrasensory, Starfall, Mind Crush, Calm Mind; learns Quick Attack 6, Brain Pulse 15,
  Future Sight 24, Eclipse Void 30, Rift Collapse 39. The first non-legendary Cosmic species (the user approved it); no
  rule reserves the type. Only existing moves and abilities: MOVES stays 194, ABILITIES 25.
- **Obtainable**: `enc_skyrend` (the cliff roosts) `any rare 2` L38–41 (below the evolution level; rare weight per
  RC-3); hollowolf by evolution. Directly placed 81 → 82, obtainable 135, families 70 (60 non-legendary). Skyrend's
  land table is 6 slots / day 21 / night 21. The first choice, `enc_ascent_route`, made the sprite planner's
  co-occurrence pairing duplicate 6 species (71 atlases, over the 68 cap); skyrend keeps 68 with none.
- **Counts**: `validate.ts` rule 3 (135), families (70), `schema.ts` `dexNumber ≤ 135`; `ach_dex_130` targets 135.
- **Layout**: encounter slots do not feed the zone layout RNG; heightfield digests and `r1-pre-move.json` unchanged.

## Post-legacy species: castlemaw #136 (2026-10-08)

- A vigilante inspired by the Punisher (Marvel): a honey badger in a long coat, a skull on its chest, cannon arms and a
  belt of bone rounds. Same source and generator path as the others (`.design/additions/species.js`, after hollowolf).
- **castlemaw**: Dark/Steel (the first species with that pairing), single stage, rare, 112 / 128 / 104 / 76, catch rate 8,
  sizeScale 1.2, abilities Intimidate / Iron Barbs, role Physical Attacker. Defaults Bite, Metal Burst, Snarl, Smart
  Strike; learns Iron Defense 6, Sucker Punch 15, Flash Cannon 24, Crunch 30, Iron Fist 39.
- **Rage Form** (`battleForm`, as hollowmane's): below 50 % hp, once per battle; Atk 160 / Def 86 / Spd 104 (max hp,
  types, ability kept), sheds its negative stages, every foe on the field −1 Defense. Signature move `Vendetta Volley`
  (Steel 110, 90 %, 5 PP, 30 % burn; `.design/additions/moves.js`, MOVES 194 → 195) replaces Flash Cannon, which every
  wild one (L44–48, its last four moves) knows. Sprite ids `castlemaw_rage_front|back`.
- **Obtainable**: `enc_umbral_observatory` `night rare 2` L44–48 (12 slots, day 27 / night 53). Directly placed 82 → 83,
  obtainable 136, families 71 (61 non-legendary). The first choice, `enc_siege_route`, made the sprite planner
  duplicate 8 species (73 atlases); umbral_observatory keeps 69 with none.
- **Counts**: `validate.ts` rule 3 (136, MOVES 195), families (71), `schema.ts` `dexNumber ≤ 136`; `ach_dex_130` targets 136.
- **Layout**: encounter slots do not feed the zone layout RNG; heightfield digests and `r1-pre-move.json` unchanged.

## The honor ledger: dustcub → lawlander #137 / badlander (2026-10-08)

- dustcub's evolution is a `split` at 30 with a new condition kind, `{ kind: 'honor', atLeast: 0 }` → `lawlander`, default
  `badlander` (core `honor.ts`; the rules are in spine §2.3). The additions row writes it as
  `splitEvolvesInto: [{ condition: "honor", value: 0, into: "lawlander" }, { into: "badlander" }]`; the generator maps
  `condition: 'honor'` with a numeric `value` to the honor condition. `schema.ts` accepts it; `validate.ts` checks an
  ability condition's ability and keeps an honor minimum inside −9..10.
- **lawlander** (#137): Ground/Fighting, rare, 110 / 106 / 98 / 70, catch rate 30, sizeScale 1.1, Keen Eye / Guts, role
  Physical Defender. Defaults Bulldoze, Counter, Mach Punch, Protect; learns Howl 6, Bulk Up 9, Power Jab 15, Slash 21,
  Iron Fist 24, Earthquake 30, Body Slam 36, Close Combat 39. Evolution only: the directly placed count stays 83, the
  families stay 71 (it is not a root), obtainable 137. `families.test.ts` / `index.test.ts` now expect two splits.

## Signature moves of the legendaries and mythicals (2026-10-08)

- **Every legendary / mythical owns one signature move** (the client plays its cinematic, `battle/signatures.ts`):
  galaxion Cosmic Pyre, voltaura Sparking Grace, sunjaw Sunbreaker Barrage, raikitsune Foxfire Voltage, zenryu
  Kamehameha, lumyth Cosmic Miracle, noxmyth Stellar Devour, bankaiser Bankai Sever (Getsuga since 2027-01-01, `retired.js`), voidraxis Rift Collapse, and the
  new **Aurora Requiem** for glacinid (Ice 130, 90 %, 5 PP, freeze 10 % — `.design/additions/moves.js`; 196 moves).
  No other species learns one: hollowolf drops Rift Collapse (its learnset ends with Eclipse Void, now L39; Brain Pulse
  18, Future Sight 27), ironcarab's L39 Bankai Sever becomes Six-Blade Storm. The client's `signatures.test.tsx`
  asserts the exclusivity.
- **They know it when met.** The signature moves were level-1 defaults, which the server's last-four rule
  (`movesAtLevel`) pushed out: no wild static, league Warden or the Champion's zenryu ever used one. Each now leaves the
  defaults (3 defaults) and is pinned as the newest learnable move, at L39 (raikitsune L27: met at L30), at or below
  every level the creature is met at (statics 30–65, league 54–75, the battle-pass zenryu L100, the mythicals L50).
- **`.design/additions/patches.js`** (new): field patches to LEGACY species rows, since `ewamon.js` stays verbatim —
  whole `moves` / `learnableMoves` replacements and `learnLevels` pins. The generator (`migrate-legacy.ts`) applies them
  after loading the legacy rows (throws on an unknown species or field); a pinned move is left out of the even 5..40
  spacing, so no other level moves, and sorts last among equal levels (it is the newest). Core's fuzz reads only
  `ewamon.js`: the digests do not change.

## Majin / Tenjin forms and bands (2026-10-11)

- Schema: `BattleFormDefSchema` gains `kind` ('majin' | 'tenjin'), `onEnter.cureStatus`, `onEnter.healFraction`;
  `TrainerDefSchema` / `LeagueTrainerSchema` gain `bands` (1..2 kinds). `types.ts` `TrainerDef.bands` / `LeagueTrainer.bands`.
- Generator: `migrateBattleForm` carries `kind` and the two Tenjin onEnter fields (keys only when set);
  `.design/additions/patches.js` may now patch `battleForm` onto a legacy row (the sprite pipeline reads the same file).
  13 species have a form: hollowmane / castlemaw (id `rage`, now `kind: 'majin'`, "Majin Form"), badlander (majin) and
  lawlander (tenjin) in species.js; infernomorel, toxshade, necrogeist, zenryu (majin) and thornback, abysspark,
  gemknight, glimmereen, solpyre (tenjin) in patches.js. Majin: base atk +28 / def −18 / spd +28 and one foe stat −1;
  Tenjin: +10 / +30 / +10, clears its negative stages, cures its status, heals a fifth.
  2026-10-26: raidori (tenjin) joins them in patches.js, 120/105/100 to 130/135/110; acier (majin, lowers def), 95/110/60
  to 123/92/88. Both are wild species: a wild acier (siege_route, the_rift, the siege_route raid) rages on its own.
  2026-10-27: clementar (majin, lowers spd), 132/112/82 to 160/94/110. Never wild (Berkest + Moon Stone).
  2026-10-27: kykaiser (tenjin) in species.js, 132/98/122 to 142/128/132, and Water becomes Water/Steel while it
  holds the form (`types`, like hyoryu's Majin and ravatar's relic forms): the first Tenjin form that changes types.
- Items: `MAJIN_BAND` / `TENJIN_BAND` key items (`slot: 'key'`, `price: null`), granted by story beats `sables_turn`
  and `the_requisition` (`grant`), with new after-lines (Sable hands over the field lens; Wynn's letter) and one Reeve line
  in `escorted_out`. Never a gate: nothing needs the bands.
- Trainers: `majinBand(tr(...))` on reeve_observatory, hollis_siege, varn_spire; league `bands` on veil (majin), aurelia
  (tenjin), zeon (majin, zenryu's Super Saiyan form). x / z unchanged, so no layout moves.
- `pnpm --filter @ewa/content run validate` OK; `npx vitest run packages/content` 21 files / 150 tests.

## hyoryu (#138, 2026-10-13)

- A legendary Ice/Dragon inspired by Daiguren Hyorinmaru (Bleach), from the user's four reference sprites
  (`.design/additions/species.js`). 138 species / 72 families / 197 moves; 11 legendary / mythical species.
- Its Majin Form changes types (Ice/Dragon to Dragon/Dark): `BattleFormDefSchema.types` (optional, one or two types) and
  the generator's `migrateFormTypes` (throws on an unknown type). Base 120 / 144 / 110 / 134, the form 172 / 92 / 162
  (the Majin template), every foe -1 Speed on entering it.
- Signature move **Crimson Lotus Prison** (Dragon 120, 90 %, 5 PP, freeze; `.design/additions/moves.js`), pinned at L39
  with `learnLevels` like the legacy legendaries. The L60 static knows Glacier Crash, Crunch, Dragon Rush and it.
- The ninth static: `LEGENDARY_STATICS` row on eclipse_shrine (-70, -70), L60, `flag:champion:zeon:beaten`, flag
  `leg_hyoryu` (flag registry; the "Nine Old Powers" achievement, was "Eight"). Not on ascent_route, the cold route the
  art suggests: there the sprite planner's pairing duplicated 6 species in the_rift (79 atlases); every zone not on the
  pair's path planned 76 with none duplicated (siege_route also failed). eclipse_shrine has no interiors and is no town, so
  no interior door or arrival point moves; the static is a separate layer from the zone plan (no layout reshuffle).
- The roster gate (`roster.ts`) wants 9 statics; `validate.ts` 138 species, 197 moves, 72 roots.

## Zone sculpts (2026-10-20)

- The user found the zones copy-paste and too linear. `src/sculpt.ts` (the field pass) and `src/data/sculpts.ts` (21
  hand-authored shapes) now give every zone its own landform; SPEC §3.11 "Zone sculpts" (amended in the same change).
- `applySculpt` runs inside `buildTerrainField` after the noise and the kind feature: lifts (polygon / circle /
  Catmull-Rom stroke, `edge` decides cliff or bank, `ragged` from the zone's own value noise), hills, road profiles
  (dry terrain, ±7 m moving average, 0.3 grade both ways, straight across `bridged` lifts), lakes, rivers, then the
  road flatten (deck samples over water are walkable and water). Random biome ponds follow (count from `sculpt.ponds`,
  kept off roads, rivers, lakes and lift outlines), then the authored-point clearings. Only + - * / and `Math.sqrt`,
  `floor`, `round`, `abs`, `min`, `max`: digests stay engine-independent.
- `placeOutcrops` scatters circle lifts from a seed (xorshift32), clear of roads, rivers, lakes, the authored points,
  the statics, the raid hotspots, the set-piece and each other; `ring` / `axes` keep a town's streets clear.
- The plan takes the sculpt's roads (`road_main` replaces the route meander, `road_<dir>` / `lane_s` replace a town's
  generated road, other ids are extra trails), its grass, its set-piece spot, fences and props, and passes on
  `bridges` (deck centrelines + heights), `crags` (cliffed round lifts) and `structures` (`dress` wall / palisade /
  tower) for render.
- Plan rules that changed for every zone: scatter keeps off slopes over 0.9 (`slopeAt`) and the water mask
  (`wetNear`), mirrored by render; water clearances use the mask for any body that is not a round pond (`roundBody`:
  r <= 18 and an extent under 2.6 r), circles stay for ponds; buildings need walkable ground varying <= 1.2 m; props keep
  off door approaches (a footprint there had a walkable hole: the spawn-director test found one under a Solenne well)
  and off the spawn, lamps too (Solenne's spawn no longer sits in a lamp post); a fence keeps its 1.87 m half-length off
  the authored points; interior pockets keep 2.5 m off water (a pocket's screen re-grades the shore and moved a water
  level).
- New prop kinds `tent` (1.3 m) and `campfire` (0.7 m) in `PROP_SOLID_RADIUS`, one travellers' camp per route.
- Retired: `test/fixtures/r1-pre-move.json` and the byte comparisons against the pre-R1 render planners (the sculpts
  change every zone on purpose). New: `test/sculpt.test.ts`. Re-baselined: `dist/heightfields/*.json`.
- `scripts/zone-map.ts` (`pnpm --filter @ewa/content zone-map <dir> [zones]`) draws top-down debug maps of the sculpts:
  the quickest way to check a shape and its reachability before looking at it in 3D.
- `pnpm test:progression` not re-run with the sculpts (about 41 min); the walker pathfinds (`server/test/pathing.ts`),
  and validate's rule 12 proves every story target reachable from the spawn.

## Handover landings on sculpted edges (2026-10-20)

- The first progression run on the sculpts stranded the walker twice: Ash Route → Cinderhold at z = -6 landed on the
  caldera rim at (58, -6), Tide Route → Stormrook at z = 11.5 on a pinnacle top. A handover keeps the lateral
  coordinate (server `entryPoint`), the routes' edges are open, and rule 12 only asks each handover band for one
  reachable sample. 14 links stranded some crossing. SPEC §3.11 "Handover landings" (amended in the same change).
- `shoulder(dir, half, from, to)` in `data/sculpts.ts`: a lift (h 12, edge 12, ragged 1) whose outline sits 4 m inside
  the playable edge, so its face runs from about 10 m in to the margin with no ledge flatter than 35° in the playable
  area. The trigger line (6 m in) closes from 2.7 m to 5 m past each end; an arrival landing on the face is unwalkable
  and snaps (8 m) to the ground at its foot. An end therefore sits 2.2 m inside the stranding stretch; a pocket narrower
  than about 5 m gets a 0.5 m sliver. A first try with a 4.5 m cliffed plateau failed the other way: its flat top is
  walkable, so the neighbour's arrivals landed on it.
- Lake shores and beds are applied after the lifts and flatten a face, so three crossings were fixed with water:
  tide_route's sea vertex (104, -30) is now (100, -24) and (125, -30) is (125, -24); its lagoon's (-104, 48) is
  (-104, 41); ascent_route's tarn lost its west end ((-108, -36) → (-94, -36), (-100, -60) → (-86, -60)) and the
  pier now ends in it at (-86, -44).
- The guard is a server test (it needs `entryPoint`): `server/test/handover-landing.test.ts`, every reachable
  trigger-line sample of every link, both ways, lands in the destination spawn's component.

## Challenge modes (2026-10-20)

- `data/challenge.ts`: the modes (`nuzlocke`, `hardcore`), their flags (`challenge:<mode>`, `challenge:cleared`,
  `challenge:failed`, `challenge:met:<zone>`), the ribbons (`fallen`, `fallen_memorial`), `challengeOf` /
  `challengeActive` / `isFallen` and the labels with each mode's rules, shared by the server and the client. The flags
  are the server's colon-namespaced ones, so `FLAG_REGISTRY` does not list them.

## Ranked seasons (2026-10-20)

- `data/seasons.ts`: `seasonAt` / `seasonByNumber` (four weeks from Monday 2026-10-05 UTC), `finalsWeek` (the last
  seven days), `seasonResetRating` (halfway back to 1000, truncated towards it, like the SQL), `seasonTitle`. Not a
  story gate and nothing in the zone layer, so no fixture moves.

## Honor shapes the world (2026-10-20)

- `data/worldHonor.ts`: the points per deed, `deedsOf` (a turn's events; only player sides' deeds count), `shadowLevel`
  (clear below 40 points, then 55 / 65 / 75 / 85 % shadow share), `shadowDarkWeight`, `shadowNotice`, and the
  hollowed town (`HOLLOWED_TOWN` Vesperveil, `HOLLOWED_LINES` by npc id, `HOLLOWED_FLAG` the client's pseudo-flag).
  Nothing here touches the zone layer, so no fixture moves; the lines are dialogue only, never a gate.

## Majin vs Tenjin seasons (2026-10-20)

- `data/factions.ts`: the two sides with their words (drawn from the bands' own descriptions: Sable's lens shows a
  thing unmade, Wynn's shows a thing held), the points per deed, `factionWinner` (none on a tie) and `chronicleLine`.

## One roaming legendary per season (2026-10-20)

- `data/roamer.ts`: the roamers (Voltaura, Sunjaw, Glacinid in turn; all three are also statics, so a missed season
  never costs a species) and the schedule: `roamerZoneAt` hashes (season, 30-minute period) over eight routes and
  steps on when it would repeat the last period's route. Every server derives the same route with no shared state.

## Ghost trainers (2026-10-20)

- `data/ghosts.ts`: the chance, the fade time, the level span, the per-zone count, the trainer id (`ghost:<username>`,
  public and unique, so the client can name the foe without a lookup), the reward and the report sentence.

## Breeding (2026-10-21)

- `data/daycare.ts`: the Daycare (Mirevale house 1) and every breeding rule as a small pure function (who breeds, what
  hatches, egg moves, honor / coat / ability slot, bandborn, egg steps by rarity, the shiny odds). The Daycare is an
  interiors-layer change only: `withDaycare` relabels the hall and turns its resident into the keeper (role
  `daycare`); the hall, its footprint, walls and props are the house's, and `ZoneDef` is untouched, so no plan, layout
  RNG, heightfield or progression fixture moves.
- The species is the first-left parent's first stage (`evolutionRoot`), so a player chooses the line by the order they
  leave the pair; legendaries and mythicals (`SpeciesDef.legendary`) never breed.

## Nemeses (2026-10-21)

- `data/nemesis.ts`: every nemesis rule as a small pure function (chances by shadow level, the fair fight level, the
  scar by how it won and its ribbon, names and titles by type, the gained move, the taunts). Nothing in `ZoneDef`, the
  plan, the layout RNG or the heightfield changes; the world gains no layer: a nemesis lives in the database and meets
  the player through the grass roll.
- Names are a type's head and a common tail (at most 12 letters, a nickname takes 16). The word tables are content so
  they can be read and tuned; none uses an em-dash.

## A living ecosystem (2026-10-21)

- `data/ecosystem.ts`: the food chain (hand rows, then a type rule over the zone's own species), the weekly pressure,
  the seasonal migrations and the honor tilt as one pure `ecosystemOf(input)` that returns the reweighted table and the
  reading the Dex shows. No `ZoneDef`, plan, layout RNG, heightfield or progression fixture moves: the authored
  `ENCOUNTER_TABLES` are untouched and a zone with no history rolls them exactly.
- `lightLevel` (worldHonor.ts) is `shadowLevel` with light and shadow swapped: the same minimum of history and the same
  thresholds over the light share. Nothing but the ecosystem reads it.
- The darkened tilt only adds Ghost species that are not Dark: `rollWild` already weighs Dark species by
  `shadowDarkWeight`, so a Dark/Ghost creature is weighed once. The reading still reports a Dark species' full factor.
- `MIGRATION_ROUTES` is hand authored, not derived: content cannot read the sprite manifest (it depends on core and zod
  only). The twelve routes were picked from the shipped manifest (a species in the target zone's atlases, not yet in its
  table, between neighbours); the client test `ecosystem-sprites.test.ts` re-checks them against the manifest, so a
  re-plan of the atlases that drops one fails a test instead of loading a stray atlas mid-battle.
- Neighbours count two zones one town apart when the town has no table: routes are only ever linked through towns.

## The bounty board (2026-10-21)

- `data/bounties.ts` holds the rules (rewards, the cut, the Lawlander bonus, limits, the schedule, refusals and their
  words) and the board as an interiors layer: `withBountyBoard` adds the Marshal (role `bounty`) and a `banner` prop to
  one hall per town, named in `BOUNTY_OFFICES`. Not every town has a Healer: Stormrook and Marrowdig keep the board in
  their Mart, and Skyrend (no Healer, no Mart) in its first house, whose resident becomes the Marshal ("the Marshal's
  Office"), like the Daycare keeper. No `ZoneDef`, plan, footprint, wall or heightfield changes; `validate` passes as
  before.
- No new render prop: the board is the existing `banner` (a post with a hanging cloth), so no atlas or render change.
- Badlander gives the right to post (not a discount): a discount plus the Lawlander bonus would let two friends mint
  money by passing a bounty back and forth. With the cut equal to the bonus, a Lawlander claim of a player's post pays
  exactly the escrow.

## Post-legacy species: cryptorb #139 → ultraze #140 or vysion #141 (2026-10-24)

- A line of unknown code inspired by Ultron and Vision (Marvel), from the user's six reference sprites: an unstable orb
  whose honor ledger decides what kind of AI it compiles into. Same source and generator path as dustcub
  (`.design/additions/species.js`, appended after hyoryu).
- **cryptorb**: Electric/Ghost, rare, 58 / 66 / 54 / 80, catch rate 45, sizeScale 0.75, abilities Levitate / Volt Absorb,
  role Special Attacker. Defaults Spark, Lick, Confusion, Charge Beam; learns Ghost Mist 6, Shadow Sneak 12, Hex 18,
  Discharge 21, Shadow Ball 27, Thunderbolt 33. Splits by honor at 34 (`splitEvolvesInto`, like dustcub): honor ≥ 0 →
  vysion (High Honor), below → ultraze (Low Honor).
- **ultraze**: Steel/Dark, rare, 98 / 128 / 100 / 78, catch rate 30, sizeScale 1.25, abilities Intimidate / Solid Rock,
  role Physical Attacker. Defaults Flash Cannon, Night Slash, Thunder Fang, Snarl; learns Metal Burst 6, Iron Defense 9,
  Crunch 15, Sucker Punch 21, Steel Slash 24, Dark Pulse 30, Gyro Ball 36, Hyper Beam 39.
- **vysion**: Steel/Psychic, rare, 96 / 112 / 106 / 90, catch rate 30, sizeScale 1.15, abilities Levitate / Natural Cure,
  role Special Attacker. Defaults Extrasensory, Flash Cannon, Calm Mind, Light Screen; learns Psych Wave 6, Smart Strike
  12, Heal Pulse 18, Mind Crush 24, Steel Tide 27, Brain Pulse 33, Future Sight 39.
- Only existing moves and abilities: MOVES stays 197, ABILITIES 25. No signature move, no battle form.
- **Obtainable**: `enc_ash_route` `night rare 2` L9–11 (an early mystery catch, raised a long way to the split at 34);
  both branches by evolution only. Directly placed 83 → 84, obtainable 141, families 73 (62 non-legendary). Ash route's
  table is 10 slots / day 37 / night 35. The zone had to pass three checks: galvan_route (the storm route, the first
  choice) planned fine for the sprite budget but its re-pairing moved rimeidol's and wooltug's atlases out of the zones
  their ecosystem migration routes lead into (`ecosystem-sprites.test`); hollow_route kept the routes but was already at
  the 14-species table cap (§13); the other zones that keep the routes are above the evolution level or water-only
  (saltmourn). ash_route: 78 atlases, none duplicated, every route drawable.
- **Counts**: `validate.ts` rule 3 (141), families (73), `schema.ts` `dexNumber ≤ 141`; `ach_dex_130` targets 141.
- **Layout**: encounter slots do not feed the zone layout RNG; heightfield digests and `r1-pre-move.json` unchanged.

## Followers with field powers (2026-10-21)

- `fieldPowers.ts` holds the rules (powers by type, the lead, the glide plan, the haunts, the dark places, loot draws) and
  `data/fieldPowers.ts` the spots, a layer of their own: no `ZoneDef`, plan, footprint or heightfield changes, every
  digest is as it was. Bramble, dig and dive positions were surveyed on the sculpted fields with throwaway scripts (open
  ground a few metres from a cliff, off the roads and the grass, 12 m from authored points; the campfire's free side; the
  middle of each lake or sea body that is open water 3 m all round) and are checked by validate rule 13.
- A bramble is not an obstacle stamp (that would move the heightfield digest and the walker's fixtures): it is a
  per-player square blocker the server adds to the player's closed gates (`brambleSolidsFor`) while FIELD_POWERS is on.
- `planGlide` lands only on ground `reachFromSpawn` reaches (the spawn's walkable component, memoised per zone), so a glide
  can never strand anyone; it only goes down (a landing at least 1.5 m lower, the flight never meets rising ground).
  The flight sinks 1 m per 3 m: a typical 6 m cliff carries about 18 m out. `cliffSample` recomputes the walkable limit's
  slope test (`MAX_SLOPE` is private to the heightfield) at the nearest sample.
- `LAVA_BIOMES` restates the server's `movement.ts` set (content cannot import the server); both say `cinder`.
- Ghost haunts use the zone plan's grass patches (`zonePlan(id).grassPatches`) whatever WILD_ENCOUNTERS says, shuffled by
  an fnv hash of zone and owner (no core RNG needed, no transcendental functions).

## Camp bases (2026-10-22)

- `data/camps.ts`: the camp layer is derived, not authored: `campOf(zoneId)` reads the sculpt's campfire and its nearest
  tent (siege_route has two tents), and puts the trophy slots and the banner on a 3 m ring at fixed angles from the
  followers' dig spot side. The angles (60, -60, 105 for the slots, -150 for the banner) were picked from a 15-degree scan
  of all 8 camps for dry, walkable ground clear of the tent, the dig spot and every other prop; `camps.test.ts` keeps
  them honest. Nothing is stamped into a heightfield (the props are walk-through), so no digest or fixture moves.
- Raids only while the owner is offline (the guard is their AI), so an online player's camp can not be robbed under
  them; the cut is 2 % floored, capped at 1,000, once per raider and camp in 24 hours; a guard more than 12 levels under
  the raider's lead is refused (no bullying low camps), a stronger one is the raider's risk.
- "Long-inactive" is the owner's `last_seen_at` 14 days back; a raider who wins then takes the camp if they hold none.
- Trophy kinds mirror what the player did elsewhere: `scar` (a nemesis beaten or caught), `legend` (a legendary species
  in the dex as caught), `medal` (the Champion's flag, or the ranked peak's tier from Silver up: there are no cup medals
  to read, Weekly Cup wins are not recorded), `achievement` (claimed), `bounty` (brought in).

## A recurring rival (2026-10-24, LLM feature 7, not in the SPEC)

- `data/rival.ts`: the rival's vocabulary and rules, pure. `rivalIdentity(seed, playerStarter)` draws a name
  (`RIVAL_NAMES`, none used by an NPC, a trainer or a species), a look (`RIVAL_LOOKS`, young trainers' render looks), a
  temperament (`RIVAL_TEMPERAMENTS`, with `RIVAL_TEMPERAMENT_TEXT`) and a signature line: the starter strong against
  the player's own starter (`RIVAL_COUNTER`), else one drawn from the seed. `rivalArc(badges, record)`: cocky, then
  frustrated once the player is ahead in the record, respectful from 6 badges (or 4 badges and 3 wins). The signature
  evolves with the badges (`signatureStage`: one stage at 3, the last at 6; `signatureSpecies` walks `evolution.into`);
  `rivalTeamSize` (2 at the first badge, one more every two badges, at most 6), `rivalLevelLead` (2 above the player's
  strongest when the rival leads the record, 1 when level, 0 behind), `rivalReward` (a route trainer's pay, 50 a level,
  at least 200), the trigger numbers (`RIVAL_MIN_BADGES` 1, `RIVAL_COOLDOWN_MS` 90 min, `RIVAL_CHANCE` 0.35 per route
  entry, `RIVAL_WALK_M` 18 to 40 m, `RIVAL_SPAWN_M` 9) and the battle trainer id `rival:<name>`.
- Nothing in a `ZoneDef` moves and no story gate reads it: the rival is drawn and placed by the server at run time.
- Tests: `test/rival.test.ts`.

## The rumour board (2026-10-24, LLM feature 8, not in the SPEC)

- `data/rumours.ts`: a town crier in every town, in the hall that keeps the bounty board (`BOUNTY_OFFICES`: the Healer,
  else the Mart, Skyrend's Marshal's Office), added by `withTownCrier` in the interiors layer after `withBountyBoard`
  (walls, props, size and doors unchanged; no `ZoneDef` change, so no layout, heightfield or fixture moves). In a
  counter hall it stands left of the counter (`CRIER_AT`, a little deeper than the mirror of the Marshal so a player in
  front of it is nearer to it than to the Healer's PC: the live check found the PC winning from the mirrored spot); in
  the house, on the Marshal's side nearer the door. New interior role `crier`; `crierId`, `crierTown`,
  `hasRumourBoard`, `CRIER_LINES`, and `rumourZones(town)`: the town and the zones one link away (what a board calls
  local news). No new prop: the board is the crier and the screen (the bounty test counts one banner in the hall).
- Tests: `test/rumours.test.ts` (one crier per town in the right hall and nowhere else, clear of walls, props, people,
  items and the door, the hall otherwise unchanged, no em-dash, the board's zones). The content gate validates.

## The Harmonic Cycle: the Elemutt line, the relics and the relic shrines (2026-10-25)

- Species 142 to 144 (`.design/additions/species.js`): `elemutt` (Normal, Inner Chi) evolves at 16 into `katamute`
  (Normal, Stance Change), at 36 into `ravatar` (Normal, Avatar Cycle). All three `rarity: 'mythical'` (no breeding, no
  wild spawn) and in `MYTHICAL_IDS`. Ravatar's own moves are pinned from 38 (it arrives at 36), Cosmic Convergence at 40.
  74 families, 144/144 obtainable, 85 directly placed (elemutt via q13).
- `battleForms` on ravatar: water, earth (Ground/Rock), fire, air (Flying), each opened by a held relic as it lands; the
  Avatar State (Normal/Psychic, Convergence as Psychic) by the Vial below 30% HP. `migrate-legacy.ts` passes
  `battleForms`, `heldItem`, `moveType` and an optional `hpBelowPct` through; validate requires a known held item, no
  band, unique ids, and never both `battleForm` and `battleForms`.
- Generator additions: `.design/additions/abilities.js` (name, desc, hooks; merged into ABILITIES, now 28), and a move
  addition may set `effectChance`, `contact`, `typeFromForm`, `effectOnlyBaseForm` and `description` (MOVES 198).
- `data/relics.ts`: the five Original Master Relics, held items with no hooks, never sold, in the content index beside
  the key items (`ITEMS` stays the 17 generated rows).
- Mythical rule: a mythical family is given once at its root, so `roster.ts` accepts a mythical whose root is a quest
  reward or the battle-pass choice. The battle pass 50 choice compares to `BATTLE_PASS_MYTHICALS` (lumyth, noxmyth).
- Quests: `q13_unaligned_pup` (Act I, the Mirevale berry-gardener, after q01: win 3, witness 5; Elemutt Lv 5) and
  `q14_harmonic_cycle` (auto-offered: the Champion plus the four shrine guardians' beaten flags, which the battle end
  reports to the quest engine; the Vial). The four guardian flags are registered (`setBy: 'server'`).
- Shrines (`data/shrines.ts`, `withShrine` after the town crier in `interiorDefFor`): saltmourn.house4,
  marrowdig.house4, cinderhold.house3 and skyrend.house4 (9 × 8 halls without an item) take the zone's dressing and
  hold a keeper, a rune gate on the Champion, the guardian (Lv 68 to 72, three themed species), a rune gate on the
  guardian, and the relic on its altar. Hall and footprint unchanged, so no zone reshuffles; the four towns'
  heightfields change inside their pockets only.
- `InteriorTrainer.requires` / `InteriorItem.requires` (and `TrainerDef.requires` / `GroundItemDef.requires` on the
  world forms): the 3 m interact range reaches past a closed gate, so the guardian and the relic carry the gates'
  flags and the server refuses without them. `walkInterior` honours a trainer's `requires`; `checkInterior`'s full
  walk starts with the Champion's flag (the postgame player), which no earlier hall gates on.
- `InteriorDef.fightsAtDoor`: a 9 × 8 hall cannot give an arena its 6.5 m, so a shrine's fight forms at the building's
  door approach in the town (`arenaAt`).
- Tests: `test/harmonic.test.ts` (8); the count tests follow (144 species, 74 families, 14 legendary flags, 198 moves,
  28 abilities, 14 quests, the full-dex achievement at 144).

## The type-gap lines #146 to #179 (2026-10-26)

34 species in 14 families from `.design/additions/species.js` (concepts: `.design/type-gap-concepts.pdf`; concept data
and sprites: `.design/imagegen/concepts/`), aimed at the thinnest types (Cosmic, Normal, Bug, Ice) and missing
combinations: first pure Bug, Ice, Ghost and Cosmic lines and 15 new dual combinations. Five lines have three stages;
corvlet is the fourth honor split (`splitEvolvesInto` at 30, augurvane at honor >= 0, else ravenmourne), so the split
tests now expect four. Comet Tap (`.design/additions/moves.js`, Cosmic, 40 power, no effect) gives twinklit and meteorb
Cosmic STAB before Starfall; every other move and ability already existed. Learnsets, catch rates, sizes and exp yields
were set next to comparable lines; flavor text is new for every species. Snowlet evolves at 44 (not the concept's 32)
so its skyrend spawn (L38 to 41) stays below its evolution level.

Spawns: one slot per root, weights and times by RC-3 and RC-7 (uncommon 5, common 6 to 9, Dark / Ghost types night
only). Corvlet, tuskling and joeyjab were first planned on galvan_route; the sprite planner then duplicated an atlas or
moved rimeidol, yaschamp or wooltug out of their migration targets, so they moved to ash_route (corvlet, tuskling) and
tide_route (joeyjab). Counts: 179 species, 199 moves, 88 families, 99 placed directly, 171 slots; the dex achievement
target follows (179).

## Dex research tasks (2026-10-26, not in the SPEC yet)

- `src/data/research.ts` (exported from the index): `researchTasksOf(speciesId)` builds a species' tasks from
  templates (seen, caught, defeated, seenNight with a night slot, seenWater with a water slot, evolved with an
  evolution, evolvedInto with an `evolvesFrom`, variant when the species or an ancestor is wild) plus specials (one
  `form:<id>` task per battle form, `signature` for a form signature move or a legendary's / mythical's newest move it
  alone learns, `honorHigh` / `honorLow` for the honor-split lines dustcub and cryptorb, `alpha` when the line is
  wild). Every tier reached gives the task's points (templates 1, specials 2; legendaries and mythicals get smaller
  counts at 2 points per template tier); `researchLevel(points)` gives 0..5 at `RESEARCH_LEVEL_POINTS` [1, 4, 8, 12, 16].
  `researchProgressOf(speciesId, counters)` gives tasks, tiers reached, points, max points and level for the UI.
- Deviation from the brief: two templates were added. "Obtained by evolution" (`evolvedInto`) so final stages that are
  never wild (the starter lines) still reach level 5; the honor tasks use a line of 5 (`RESEARCH_HONOR_LINE`), since
  the split itself sits at 0. elemutt is the tightest species: its 16 points need every tier it has.
- `validate()` checks every species: at least one task, unique ids, counters the server writes, ascending tiers,
  positive points, every task completable by that species (night / water slots, evolutions, a wild line, its forms,
  its signature moves existing) and level 5 reachable from those tasks alone.
- Tests: `test/research.test.ts` (7, incl. a mutation that drops elemutt's evolution).

## astaroth (#180) and the Sunken Crypt (2026-10-26)

- `astaroth` (Dark/Ghost legendary, 118 / 150 / 104 / 128, Intimidate / Guts), signature move Demon Lord's Descent
  (Dark 120, 90 %, 5 PP, flinch) pinned at L39 like the other legendaries. The tenth static: L60 after the title.
  Counts: 180 species, 200 moves, 89 families, 99 placed directly; the dex achievement follows (180) and the statics
  achievement becomes "Ten Old Powers".
- Hideouts (`src/data/hideouts.ts`, a layer the spine did not have): a building of its own outside the zone plan,
  here Vesperveil's Sunken Crypt at (-50, 35) on the graveyard plateau, door east. It never feeds the layout RNG:
  `planInteriors` places its hall after the town's own pockets (so theirs keep their spots, checked: the seven
  Vesperveil pockets are unchanged), clear of the building; `stampHideouts` marks the building unwalkable after the
  obstacles (only vesperveil's heightfield digest changes); the client draws it as a `crypt` building. Its hall is a
  14 × 22 m `crypt` template in the new `abyss` theme: a foyer with the warden, an anti-magic seal (a `rune` gate on
  the Champion's flag), the throne chamber with one arena and a five-leaf clover sigil (`clover_sigil` prop).
  The full 16 × 26 m first draft did not fit Vesperveil's outer band.
- `LegendaryStatic.interior` (optional, schema too): x / z stay the building outside (dex habitat, professor facts,
  the sprite planner's §7 table), the creature stands at (`lx`, `lz`) in the hall. `staticsFor(zoneId)` resolves it
  to the world point in the pocket (memoised), so the server's interact check, the client's billboard and the
  walker all use it unchanged; `heightfield` sculpt points, `arrival` and pocket placement skip interior rows.
  `checkInterior` checks such a static is on the floor and reachable once the Champion is beaten; `validate` checks
  the crypt's door instead of the static at zone level, and that the building overlaps no pocket or plan building.
- The gravetender gains a `react` on the Champion's flag pointing at the crypt (data only: npc x / z alone feed the
  layout).

## Dex order (2026-10-26)

- `dexNumber` is no longer the source insertion order. `migrate-legacy.ts` `dexOrder` numbers the dex after migrating: the
  starter lines (bramblecub, cindercap, glimfin) first, then every other evolution line together in source order, then
  the legendaries, then the mythicals. Rows are emitted in that order. `DEX_STARTERS` in the generator must name the
  same set as `STARTER_ROOTS` (`data/arena.ts`); `index.test.ts` checks both the set and the order.

## Species heights (2026-10-27)

`sizeScale` is no longer emitted: `heightM` (metres) comes from `.design/additions/heights.js`, judged by eye from each
sprite, its flavor and its line (the player is 1.55 m). A species missing from the table, or a table key that names no
species or battle form, fails the generator. A battle form gets its own `heightM` only when keyed `<species>_<form>`
there (17 forms rise past their species, e.g. hyoryu 3.5 → Majin 3.8 m); the rest stand as tall as the species.

## The Mire Route foosball club (2026-10-28, not in the SPEC)

- `data/foosball.ts`: six villagers playing table football on the dirt patch at (-73.7, -4.8), north of the road and
  east of the bluff trail (measured in the render sandbox). Each is a `TrainerDef` (two creatures, Lv 5 to 7, rematch
  after 3 days) and a rigged model from `tools/creature-models --npc`.
- A layer beside the ZoneDef, like the interiors and obstacles: `ZoneDef.trainers` feed the layout RNG and the
  heightfield, so the club is not in `ZONES` and the zone is byte-identical. Every lookup by trainer id asks
  `foosballTrainers(zoneId)` beside the zone's own (server `findTarget`, client `foe.ts`, the interact prompts,
  validate). They are not in the trainer-sight list: they never walk up to the player.
- Placement is authored in the table's frame (cm, the scad's) and turned into world metres; `foosball.test.ts` checks
  that every grip a person holds lands on its rod. `solid` (the table and the six, grown by the capsule) is a
  client-side movement blocker only, like a gate: prediction is stricter than the server, never looser.
- Talking: their lines, paging past the last (the challenge) starts the battle, Escape walks away; once beaten, their
  `defeat` line and the challenge again (the server keeps the cooldown). The lines double as the NPC chat persona.
- The battle shows their `look` (a person of `public/people/`), not the rigged model.

## kelvyre (#181), the divided mythical (2026-10-30)

- `kelvyre` (Fire/Ice mythical, 108 / 142 / 92 / 138, 2.1 m): a Mewtwo-inspired lab creature split down the middle,
  one half fire and the other ice. A single mythical (`MYTHICAL_IDS`, its own family: 90), the reward of the new
  postgame quest `q15_divided_core` (Forgewall, giver null: the Champion, 140 witnessed, 30 wins; L60, flag
  `mythical_divided`). Not in the battle-pass choice, so `BATTLE_PASS_MYTHICALS` stays lumyth / noxmyth.
- New ability Thermal Divide (`.design/additions/abilities.js`): `statusImmunity` burn + freeze and a defender
  `modifyDamage` 0.5 for Fire and Ice moves, both existing hook kinds (core unchanged, fuzz digests unchanged).
- Signature move Thermal Shock (Ice 120, 90 %, 5 PP, burn at the default 30 %, non-contact), pinned at L39 so the L60
  reward knows it beside Ice Beam, Flame Dash and Extrasensory. 181 species, 201 moves, 29 abilities, 15 story quests;
  the "all species" achievement target is 181.

## Team Ewamon HQ (2026-10-30, not in the SPEC; an easter egg)

- `data/devTeam.ts`: Mirevale's house 5 (the only plain 9 × 8 house) is the office of the four students who built the
  first Ewamon in 2022 for the HvA EWA project: Red1, Internet Friend (Mohaned), King Smali (Yasser) and Mr Ching
  (Yasin). `withDevTeam` joins the house wrapper chain like `withShrine`: same template, size, entry and exit, so no
  pocket moves and the zone plan is untouched; only the hall's own walls change (the Mirevale heightfield and the
  client's zoneSpecFor digests moved, nothing else).
- The four are `InteriorNpc`s (role `resident`) with two new optional fields: `model` (a rigged `/npc-models/` model the
  client places instead of a character rig) and `persona` (who they are for the LLM talk). `npcsOf` passes both on.
- `InteriorDef.boards` (optional): readable text in a hall, the interior counterpart of a lore tablet; client-local.
  `checkInterior` requires each board reachable from the entry. The team's board reads the pinned 5/12/22 Discord task
  list and the 8/10.
- Their banter (15 lines) loops over their heads while the player is inside; their pets (Darkone, Moflame, Resilian,
  Yaschamp) stand beside their chairs (`devTeamPets`). `devTeamModels(at)` gives the desk and the four in world
  coordinates for the client and the render sandbox.
- Achievement `ach_original_party` (31 achievements now): four `talkTo` objectives, one per member. `validate` counts
  the four as known NPC ids. Never a story gate.
- The outside (`DEV_TEAM_FRONT`): one rigged set piece on the house's door (the Yaschamp pixel logo on a blade sign, the
  team's group picture; four bikes, a pallet bench, pizza boxes, string lights). The plan building is untouched: the
  door is measured from `zonePlan('mirevale').doors` like the foosball table, and `devTeam.test` fails if the plan ever
  moves it. Its bike rack and bench are client-side blockers that keep the door approach clear.
- From Red1 and Yasser's retelling: new personas and lines, 24 banter lines (the tests Mohaned kept quiet about, the
  Ewadex made of if statements, the dawn after the missed deadline). `DEV_TEAM.away`: Mohaned's kapsalon run, rolled by
  the client once per visit (`devTeamAwayRoll`, 1 in 7) with its own banter (`devTeamBanter(away)`, never by him);
  `devTeamModels(at, away)` leaves him out. `OG_2022_SPECIES` / `isOg2022`: the twelve originals (validated as real
  species), marked in the client's Ewadex. The board gained the OG list.

## The thunder-drum oni line #182 to #184 (2026-12-09)

- `dondon` (62 / 66 / 54 / 58, 0.6 m) evolves at 24 into `thundrum` (80 / 92 / 66 / 80, 1.3 m) and at 40 into `raikoni`
  (106 / 128 / 92 / 78, 2.3 m): the first Electric/Fighting family, an imp whose belly is a taiko drum that grows into a
  thunder oni ringed with eight drums. Lightning Rod / Guts, existing moves only. Dex 166 to 168 (the line sits after the
  other lines), so the legendaries and mythicals moved up three.
- `raikoni` has a Majin form (`kind: 'majin'`, the template: 156 / 74 / 106, clears its own drops, lowers every foe's
  Speed by one), no signature move. Raikoni at 40 is in time for the Majin Band (Act II, around L40 to 45).
- `dondon` spawns on tide_route (`uncommon 5`, any time, L12 to 15); the user approved weight 4, but RC-3 fixes every
  uncommon slot at 5. galvan_route, the storm route its type suggests, would move rimeidol's and wooltug's atlases out
  of their migration targets (the same reason corvlet, tuskling and joeyjab left it). tide_route now has 14 species,
  the cap.
- 184 species, 91 families, 101 directly placed; the "all species" achievement target is 184.
- Shiny: `SHINY_TUNING` dondon (hue 140, saturation 1.4, lightness 0.95), a rust-red oni with cyan drums; truer reds
  fall within 30 degrees of the verdant variant (110). Re-deriving `shinyDerived.ts` also moved kelvyre (its animated
  thumbnail now reads violet), so kelvyre is pinned in `SHINY_TUNING` at the palette it shipped with.

## The ink-brush weasel line #185 to #187 (2026-12-10)

- `blotkit` (50 / 56 / 42 / 70, 0.4 m) evolves at 20 into `sumistoat` (68 / 84 / 58 / 94, 1.0 m) and at 36 into
  `calligrave` (88 / 114 / 76 / 114, 2.0 m): the first Dark/Psychic family, living calligraphy, memories written in soot
  ink. Inner Chi / Competitive, existing moves only. Dex 169 to 171 (after the oni line), so the legendaries and
  mythicals moved up three again (the Elemutt line is 184 to 186, kelvyre 187).
- `calligrave` has a Majin form (`kind: 'majin'`, the template: 142 / 58 / 142, clears its own drops, lowers every
  foe's Defense by one), no signature move. Calligrave at 36 is in time for the Majin Band.
- `blotkit` spawns on ash_route at night (`uncommon 5`, L8 to 11; sumi ink is soot). ash_route is no ecosystem
  migration target and now has 14 species, the cap.
- 187 species, 92 families, 102 directly placed; the "all species" achievement target is 187.

## The legendary trio of Body, Mind and Soul (2026-12-10)

- Titanox (Fighting/Cosmic, 150 / 180 / 145 / 105), Vespera (Psychic/Cosmic, 120 / 160 / 100 / 200) and Necrion
  (Ghost/Cosmic, 145 / 150 / 175 / 110), 580 each: the three strongest species, above Voidraxis (540) and every battle
  form (556 at most). The user's art (one 3 x 2 sheet) and decision; they replace the legacy Galaxion, Voltaura and
  Glacinid completely. Story bible §2.10.
- **Retiring a legacy row.** `ewamon.js` is verbatim and `patches.js` can only change a row, so the new
  `.design/additions/retired.js` lists retired species and moves and `loadLegacy` drops them after the merge (the sprite
  pipeline's `legacy.ts` does the same). `teamReplacements` maps the legacy `world.js` team names the sprite planner
  still reads. Core's fuzz fixture reads only `ewamon.js`, so it keeps the old rows and the digests do not move.
- **Dex numbers.** `DEX_LEGENDARY_LEAD` in the generator puts the trio first among the legendaries, so they take 172 to
  174, the retired numbers, and no other dex number moves. Totals stay: 187 species, 201 moves (Chainbreaker, Fourfold
  Halo, Soulchain in; Aurora Requiem, Cosmic Pyre, Sparking Grace out), 10 statics, 16 legendary flags. ABILITIES goes
  29 → 32 (Unchained, Halo Sight, Last Name, existing hooks only).
- **Signatures** use the two core fields added for them (core notes, `hits` / `pierceDef`): Chainbreaker Fighting 140,
  contact, ignores raised Defense, lowers Defense; Fourfold Halo Psychic 35 x 4, never misses; Soulchain Ghost 120, the
  existing `trap` at 100 %.
- **Statics** take the retired statics' exact slots (glacinid's in the ascent cirque, voltaura's on galvan_route,
  galaxion's at the great lens), so no plan, layout or heightfield changes. All three gate on `flag:holds_loosed` at
  Lv 60, above Varn's ace (55). The season roamer is now Raikitsune, Sunjaw, Hyoryu; the trio never roams.
- **Story.** New beat 29 `three_holds` (celestial_spire, Wynn, need `spire_confronted`, set `holds_loosed`); 34 beats.
  Added lines in b24, the b28 after-block, b31 and b34; `holds_loosed` reacts for Tam (behind `name_held`), the cirque
  watcher (new base line) and Quill (before `spire_confronted`, the first matching react wins); `lore_ascent_cirque`
  rewritten in place as "What the Hands Cut" (same id and position, so the plan does not move). Optional quest
  `q16_hands_word_name` (witness all three; 30 000 money, flag `holds_held`), auto-offered at the Spire.
- **League.** The trio is on no team: Sylvane's glacinid became blizzraak (her rematch mesadrake), Aurelia's voltaura
  stellaria and Kirei's galaxion hollowolf, at the same levels (easier, never harder, so the progression walker's fights
  stay winnable).
- **Shiny.** Titanox is pinned in `SHINY_TUNING` (cobalt with violet shackles); the derived shift turned its red muscle
  magenta.

## 2026-12-10 The Dreamrift (brief `.design/dreamrift.md` §3; SPEC §3.20 to be written from it)

A new dream every day: three generated strata and the Deep, each a story zone built through the same pipeline as the
21 authored zones, plus the day's plan (sources, pools, echoes, relics, caches, boss, title).

- **API.** `src/dreamrift.ts` (the day): `DREAMRIFT` (crewMax 4, picks 3, level 50, descendMs 8000, maxRunMs 45 min,
  bossLevel 55, floors 4, echoesPerFloor 3, cachesPerFloor 2, firstDay), `DREAMRIFT_FIRST_DAY`, `DREAM_FLOOR_LEVELS`,
  `DREAM_BOSS_POINT` (0, 12), `DREAMRIFT_BOSSES` (every species with a Majin form, zenryu / hyoryu weight 3),
  `DREAM_SOURCES`, `dreamriftDay(dayKey)` (memoised, 16 days), `dreamFloorOf(zoneId)`, `dreamriftNumber`,
  `dreamriftDayKey(ms)` (UTC), `dreamriftDayStartMs`, `dreamriftDayAfter`, `isDayKey`, `evolveForLevel`, and the ids
  `dreamZoneId(dayKey, floor)` → `dream_<yyyymmdd>_<floor>`, `isDreamZoneId`, `parseDreamZoneId`. `src/dreamFloor.ts`
  (the ground): `dreamZone(id)`, `dreamSculpt(id)`, `dreamFloorBuild(id)` (zone + sculpt + surface + the attempt that
  passed; LRU of 8), `generateDreamFloor(id)` (uncached), `draftDreamFloor(id, attempt)` (diagnostics),
  `dreamFloorProblems(zone, surface)`. `data/dreamrift.ts`: `DREAM_RELICS` (11: 6 held, 5 run with their numbers in
  `effect`), `DREAM_HELD_RELICS` (the 6 as `ItemDef`s, existing hooks only, `price: null`, registered in
  `createContentIndex().item`), `DREAM_CACHES` (3, with `effect`), the echo line, lore and stranger banks.
- **Plumbing.** `buildZoneSurface(zone, opts?)` and `planZone(zone, base, sculpted?, opts?)` take
  `ZoneLayoutOptions { sculpt?, setPiece? }`; absent, the authored zone's own (`SCULPTS`, `setPieceFor`), or for a dream
  id the generator's. `setPieceFor(zoneId)` (plan.ts) is `SET_PIECE_BY_ZONE` for the 21 and the source's set-piece for a
  stratum (`rift_maw` in the Deep); `SET_PIECE_BY_ZONE[dreamId]` is undefined, so callers use `setPieceFor`. A dream id
  resolves in `zone`, `getZoneSurface` / `getHeightfield` / `zonePlan` (the floor LRU, separate from the authored
  cache), `encounterTableFor` / `encounterTable('enc_<id>')`, `arrivalPoint` (the spawn, not cached there),
  `harvestStateFor` ('thinning'), `interiorsFor` / `interiorAt` / the other interior views ([] / null), `staticsFor`
  ([]). Unknown ids, and dream-shaped ids that are not a date, still throw RangeError. The one cast: `DreamZoneId` is a
  branded `ZoneId` made in `dreamZoneId` only.
- **Unchanged.** The 21 zones build byte-identically: every committed `dist/heightfields/*.json` digest, and a sha256 of
  every zone's `JSON.stringify(plan)`, interiors, arrival point and table taken before the change and after it matched
  (scratch comparison); the test `dreamrift.test.ts` pins the digests again and that spelling the options out
  (`{ sculpt: SCULPTS[id], setPiece: SET_PIECE_BY_ZONE[id] }`) gives the same plan JSON and digest.
- **The day.** `createRng('dreamrift:' + dayKey)`, forked per concern (sources, boss, title, relics, each floor).
  Sources: three distinct zones with a table, never `the_rift`, at most one town, three different biomes (always
  possible over the 14). Pool: the source table's land slots (alpha rows skipped; all slots when fewer than four land
  species, so Saltmourn's harbour fish walk in the dream), each evolved along level evolutions (first branch of a split)
  at the band's low level, merged, ≤ 12; the generated table `enc_<zoneId>` keeps each species' best tier and weight,
  `timeOfDay: 'any'`, the floor's band. Echoes, weakest first: strangers from a bank (only where the place has too few
  trainers), the place's trainers by their ace's level, its leader last (the gym leader; Solenne, which has none, a
  Warden); 2, 3, 3 creatures from the trainer's team strongest first, evolved at the band's high level and at that
  level, filled from the pool; `bands` kept; `doubles` dropped; `reward: 0`, `rematchDays: null`; two lines each from
  `DREAM_ECHO_LINES`. No spoilers: the Dreamrift opens at one badge, so the Provision's named faces (Varn, Reeve,
  Hollis; Quill never battles), the three Wardens and Champion Zeon (`DREAM_UNNAMED_TRAINERS`) are never named: their
  echo is a stranger from the bank with the same team species and no bands; a test sweeps 120 days for
  `DREAM_UNNAMED_NAMES`. The day plan's echoes carry x = z = 0: `dreamZone(id).trainers` holds them placed. Relics: one
  held, one run and one more per stratum, nine different over the day. Caches: two of the three per floor. Title:
  "<opening> <word A> and <word B>" (`DREAM_WORDS`). Legendary bosses come up 6 / 16 = 37.5 % of days (the brief's 3x
  weighting; "about every other day" would need 5x).
- **The floor grammar.** Each stratum is laid out in a local frame (u spawn → stair, v across) and turned onto a seeded
  side by an exact quarter-turn. Skeleton: `road_in` from the edge through the spawn (−70, s0), one bend (echo 0 waits
  12–20 m out on its outside, at the end of `trail_echo0`), into the story platform's rim (echo 1 on the paved circle,
  away from the road mouths); `road_out` from the rim, a second bend (echo 2) to the Waking Stair (66, t0); the S or C
  of the two bends, their depth and the jitter are seeded. The lore tablet stands 7 m off the road 6 m past the spawn,
  the set-piece ~14 m beside the stair, its long axis along the route on the side the road does not come from. Then one
  primary landform and one secondary, the seeded pick first, then the biome's others in turn (`FLAVOURS`): crossings the
  road meets once (a stream with a bridge, a bridged ravine with or without its stream — lava in cinder — or a ruined
  wall / palisade in broken runs with towers and a gate where the road cuts the crest), rings round the platform (a moat
  with two bridges, a bridged chasm ring, a sunken walkable bowl with or without rim stones, a ring of standing stones),
  decorations round an echo (standing stones, a bridged crater rim, a walkable hollow), and hosts that hold a cache (a
  cliffed mesa or a terrace shelf with a ramp path, a lake — a sea bite into the field edge in salt — with a shore
  trail). The remaining caches go to the end of a side trail. Tall grass: 4–7 ellipses set back along both main roads
  (exact ellipse tests against points, roads, landforms, the platform and each other). Dressing last: crags in one to
  three clusters plus strays, hills as ridges of overlapping domes, all clear of the rest. Every coordinate is on the
  1/4 m grid; only + − × ÷ and `Math.sqrt / round / floor / abs / min / max` (a test greps the two files).
- **Ramps are drawn from the top down.** A road profile lags its terrain in the direction it is drawn (forward grade
  pass, then backward); drawn upward, the climb would still be rising where the cache's flat clearing starts, and the
  clearing's 4 → 8 m blend pinched it into a cliff. Drawn from the cache down, the top stays level and the climb lands
  outside the mesa as an embankment, so a mesa stands `h / 0.3` + 2–5 m off the road.
- **The Deep** (fixed frame): a shelf across the north the path comes down from (a ramp), a sunken walkable arena
  (r 30, h −2.5) round the platform with the boss point (0, 12) on it, standing stones on its rim, `rift_maw` at
  (≈0, 47), two or three chasms out from the arena (never north or through the maw), up to two black pools, spires. The
  caches stand beside the path above and below the shelf, the lore by the spawn (0, −70).
- **Validation and retries.** Each attempt is built (`buildZoneSurface`) and must pass `dreamFloorProblems`: ≥ 45 %
  walkable and the spawn, every echo, cache, the lore, the stair (and its target, the spawn), every grass centre and the
  Deep's boss point reachable from the spawn within 3 m, ≥ 4 grass patches. A failure retries with the attempt in every
  seed (`dreamfloor:<id>:<attempt>`, `layoutSeed = fnv1a32(id#attempt)`) up to 8, then the fallback (the skeleton alone,
  rough 0.6, no landforms or dressing), which passed for all 480 floors of the 120 test days. Validate rule 14 runs the
  day checks and the floor validation for `DREAMRIFT_SAMPLE_DAYS` (8 days) plus, in the CLI, today.
- **Timings** (this machine, `dreamrift.test.ts`, 120 days from 2026-12-10, 480 floors built uncached): mean 30 ms,
  median 22 ms, p95 84 ms, max 124 ms per floor including retries; 471 floors passed on attempt 0, 9 on attempt 1
  (each short of grass), none needed the fallback. A build is ~20–50 ms (a story field, 401²).
- **For the server and client.** The stair warp's target is the spawn (`toX/toZ`); the room decides what touching it
  does, and the client should not draw a warp room at its `:to` marker. Caches are `ZoneDef.items` whose `item` is a
  `DREAM_CACHES` id: they are not ground items to pick up. The floors' `encounterTable` is the generated one; the Deep
  has none. Echo ids `<zoneId>.echo<n>`, cache ids `<zoneId>.cache<n>`, lore `<zoneId>.lore`, stair `<zoneId>.stair`.
- **Debug map.** `pnpm --filter @ewa/content zone-map <dir> dream_20261210_0 …` draws a floor (echoes orange, caches
  cyan, lore blue, the stair a violet ring, the Deep's boss point black) and prints its attempt and landforms;
  `dream_<…>@<n>` draws attempt n unvalidated.

## The Dreamrift's balance (2026-12-10)

- Measured by the server's simulation (`packages/server/src/game/dreamriftSim.ts`): `DREAM_FLOOR_LEVELS` strata bands
  [40, 42] / [42, 44] / [44, 46] (were [46, 48] / [48, 50] / [50, 52]; echoes still fight at the band's top), echo teams
  1 / 2 / 2 (were 2 / 3 / 3), and three `DREAMRIFT` numbers the server applies: `echoGiveBack` 1, `descentFloor` 0.5,
  `bossHpBase` 1 + `bossHpPerFighter` 1.25. Second Wind's effect is now `descentFloor` 1 (was `reviveOnDescent`, one
  fainted creature at 50 %). Team sizes and levels never feed a floor's layout: the generated ground is unchanged, and
  the 21 zones are untouched.

## The mythic band forms (2026-12-10)

`.design/additions/patches.js` gives lumyth a Tenjin form (130/150/130) and noxmyth a Majin form (148/102/148, lowers
the foes' speed); `species.js` gives kelvyre `battleForms: [majin 170/74/166 (lowers def), tenjin 152/122/148]`, the
first species with both. `validate.ts` accepts a `battleForms` list that is exactly one Majin and one Tenjin form, each
on an hp line and without a held item; the relic checks (one held item per form) apply only to lists with no band form.
`daycare.ts` reads `formKinds`: a bandborn egg names its band only when the parent species has exactly one. Achievement
`ach_mythic_bands` "Held and Unsaid" (act 3, 12 000 money + 2 star pieces) asks for the three mythical quest flags
(`mythical_morning`, `mythical_night`, `mythical_divided`): 34 achievements with the Dreamrift pair. All three are quest rewards, never wild,
never story gates. Shiny: forms share their species' family palette, so nothing new.

## Ambient creatures (2026-12-11, not in the SPEC's content part; client §20.4.10)

- `data/ambientCreatures.ts` (`AMBIENT_CREATURES`, `ambientFor`): 75 creatures over the 9 towns and 8 routes, none in the
  story zones. A layer beside `ZoneDef` like `statics.ts` / `trainerPairs.ts`, so the plan, sculpt and heightfield (and
  their fixtures) never see it. Fields: zone, species, world x / z, optional `facing`, `interior` (hall id), `near` (the
  NPC a pet belongs to), `when` (flag).
- Spots were found with a throwaway scan of `zonePlan` (authored points, roads and door paths, grass patches, water
  bodies, the spawn's walkable component): water's edge, 3 to 9 m off a road, or 1.4 m beside an NPC facing the origin.
  Species from the zone's encounter table, a town's from its route and gym type; no legendary, mythical or quest species.
  None under `AMBIENT_MIN_HEIGHT_M` 0.5 m (2026-12-11, the user's call after the live check): at true size a puffinch
  (0.25 m) was a speck beside a trainer, so 25 small ones became their evolved forms or another zone species (puffinch
  to gustling, the healers' dreambud to starwhim, wickling to ignispectre, ...).
- `ambientCheck.ts` `ambientProblems` (run by `validate`; data checks only with `skipHeightfields`): known zone and
  species, not legendary or mythical, walkable dry ground, reachable from the spawn, outside the tall grass (it would
  read as a wild spawn), in its stated hall or the open, within `AMBIENT_NEAR_M` 2.5 m of its NPC, at least
  `AMBIENT_CLEAR_M` 2 m from every other authored point, at least `AMBIENT_MIN_HEIGHT_M` tall. Test: `ambientCreatures.test.ts`.

## The coat variants retired, shiny stays (2026-12-11)

Removed: `WEEKDAY_VARIANT`, `VARIANT_PALETTES`, the events' `variantBonus` (two event descriptions rewritten),
`eggVariant`, the research `variant` counter and its "Variants caught" task (`validate` no longer knows the counter),
the `VariantPalette(s)` / `WeekdayVariant` types and their zod schemas. `VariantPalette` is now `ShinyPalette` (same
shape) for `shiny.ts` / `shinyDerived.ts`. `VARIANT_CHANCE` became `RETIRED_COAT_DRAW_CHANCE` (0.03): the server's spawn
director still takes the retired roll's draws so seeded streams stay as they were. The mythos orb's description is
alpha-only now, through the generator (`scripts/migrate-legacy.ts`), not the output; its bonus kind keeps the name
`alpha_or_variant`. `shiny.test` checks the 30 degree gap against 0 only; the sprite pipeline still keeps clear of the
old hues so a re-run reproduces `shinyDerived.ts`.

## The Giant Den (2026-12-14, spec §30.4.12)

- Why: the user's Dynamax-style den. A crew of one to four goes down three forks (two tunnels each, every tunnel
  showing its giant's first type) to the week's legend, the way Sword and Shield's Max Lair does: a path map between
  giant raids, not a maze to walk.
- `giantDen.ts` is the run's plan, pure from an 8-hex run key and the week (`denWeek`: weeks from the first Monday of
  1970, so the legend changes Monday 00:00 UTC). Legends: the ten `rarity: 'legendary'` species in dex order (the
  mythicals stay out). Fork giants: every fully evolved non-legendary species (`evolution === null`); no giant twice
  in a run, the two of a fork of different first types when the pool allows.
- Chamber floors (`denFloor.ts`, ids `den_<key>_<0..3>`) are the Dreamrift Deep's sunken arena. Its ground was moved
  out of `draftDeep` into `sunkenArenaGround(rngKey, fallback)` with the same draws in the same order, so every dream
  floor stays byte-identical (the Deep still seeds `dreamdeep:<id>:<attempt>`); a den chamber seeds
  `giantden:<id>:<attempt>`, has no caches, echoes, grass or warps, one lore tablet, `signature: 'giant_den'`, and
  validates with `dreamFloorProblems` (the boss point reachable from the spawn).
- Den ids resolve at the same accessors as dream ids (`zone`, `getZoneSurface`, `buildZoneSurface`, `arrivalPoint`,
  `encounterTableFor` null, `setPieceFor` 'rift_maw', `harvestStateFor` 'thinning', `interiorsFor` none, `staticsFor`
  none). `isDreamZoneId` stays false for them: a den is not a dream.
- The validate gate draws four runs' plans and builds their sixteen chamber floors.
- No den entrance was added to any `ZoneDef` (that would reshuffle the zone's layout); the den opens from its screen.

## Ewa Utopia: the wild zone (2026-12-19; SPEC §3.22, brief `.design/ewa-utopia.md`)

- `ewa_utopia` is zone 22 of `ZONE_ORDER`, kind `wild` (768 m, interior 736, sampled every 1 m: `heightStepFor`).
  `Heightfield.step` and `HeightfieldJson.step` are numbers now (0.5 everywhere else). deepcut_route gains `links.n`, the
  sculpted spur `road_n` and two north shoulders (a 28 m canyon mouth at x = 0); its committed heightfield changed.
- `regions.ts`: region maps (Voronoi of sites after a two-octave domain warp), read through one 1 m raster per map so every
  caller agrees; `regionBoxes` bound each region's scatter. `data/utopiaSculpt.ts` is the landform; the Skywell's isles
  are plateau cut by chasm rivers that drain into the Well, so roads over them become bridge decks (a bridged lift only
  levels a road, it makes no deck; decks need water).
- `plan.ts`: a `wild` layout has no plaza or generated road (a link needs a sculpted `road_<dir>`); `wildSolids` plans
  trees, willows and rocks per region (render's scatter mirrors it; the rock grid is clipped to ±(half + 20) like
  render's). `campOf` is null for a `wild` zone.
- `data/utopia.ts`: the roster (`UTOPIA_SLOTS`, 200+ slots tagged with region, some with weather or landmark), the badge
  bands (`utopiaBand`, `utopiaLevel`, `utopiaCatchCap`), temperaments, roaming speeds and the landmark positions.
  `UTOPIA_TABLE` resolves through `encounterTable('enc_ewa_utopia')` but stays out of `ENCOUNTER_TABLES` (the sprite
  planner, the roster rules, the Dex habitat and research read that list); `validate.ts` checks its own rules for it.
- Deviation from the plan: per-region biomes reuse the eleven existing biomes (grove, salt, vesper, marrow, shrine, forge,
  cinder, storm, sky); the new looks (fungal, crystal, mesa, cloud) are a later art pass.
- 2026-12-19 M7: `UTOPIA_LANDMARKS` (14 original set pieces with models `ulm_*`, heights and yaws), `UTOPIA_STAR_STONES`
  (7), the discovery flags in the registry (`setBy: 'server'`, as the Dreamrift's), the achievements Utopia Cartographer
  and Seven Stars (36 achievements), five fan campers in Utopia's NPCs, and the Gravity Crater's bowl in the sculpt.

## Who wears which face (2026-12-23; SPEC §3.12)

- The characters are sculpted people now (`tools/creature-models/sculpt/trainers/`, `public/people/people.json`). A look id
  names a kind of person; the old ids stay (`casual_male`, `old_classy_female` …), because saves and rivals hold them.
  `cast.mjs` there maps a look to its person. New looks: `emberwright` and `starcounter` (21 in all).
- `data/people.ts` `personLook(look, name)` gives an NPC, trainer or rival one of the coloured versions of their look
  (`<look>:v1` …), from a hash of look and name: the same person in the world, in their hall and in battle, without a field
  on any def. `LOOK_VERSIONS` counts the versions per look (1 to 4; a new version there needs its model in the tool's
  `_versions.mjs`). A look that already names a palette, or has no versions, passes through.
- `FACES` fixes the people of the story by name (0 = the plain look): the leaders, the Wardens, the champion, Sable, Wynn,
  the Provision. The plain look is otherwise the players' own: `personLook` is never applied to a player body.
- New bodies: `emberwright_f`, `tidewarden_m`, `stormrunner`, `starcounter_f` (18 in all).
- Other looks for a few named people, now that somebody fits them better: Nyx Hollow (`ninja_male`), Warden Kirei and the
  astronomer of Skyrend (`starcounter`), the smith of Cinderhold, Kindler Ysolde and Flame Guardian Ignatia
  (`emberwright`). Only the `look` field moved, so no layout, heightfield or fixture did.
- Test: `people.test.ts` (stable versions, outdoors nobody stands in the same place as their double, `people.json` has a
  model for every look, palette and version).

## The first two gyms, tuned (2026-12-24)

Mira's and Karn's teams are no longer the legacy ones, and Sable (Mire Route), Kindler Ysolde and Hiker Born stand a level or three
lower: a simulated newcomer won either gym within two tries in a quarter of the runs, now in nine of ten (`.design/first-hour.md`,
`pnpm --filter @ewa/server sim:first-hour --legs 2`). Hall trainers derive their teams from the leader's. A league team may hold no
stone or trade family (`progression-items.test.ts`), which is why Mira has no mossling.

## Townsfolk (2026-12-24, not in the SPEC; client "Towns that live")

`data/townsfolk.ts`: 89 people without a part in the story, eight or nine to a town and two to a route. No position: the client finds
roads, doors and benches in the zone plan, so nothing here touches a layout. A row's order is its worth (a weak machine shows the first few).
`townsfolkProblems` (its test) keeps them apart from the story: a coloured version nobody else wears in that zone, a trade instead of a name,
lines of at most 140 characters. One line at a time is all they say; `late` lines are for after dark.

## The climb from gym three to the Champion, tuned (2026-12-24)

All twelve league teams, the story bosses from Tide Route on and twelve route trainers changed with the exp rule (SPEC §2.16); numbers in
`.design/first-hour.md`, "The climb". Every leader keeps their type and ace, apart from Mira's, who stands one stage lower. The story's
fights at the Observatory came down by about eight levels: they open after Nyx and stood above Rell and Sylvane. Two things to know before
changing a team: a hall's trainers take theirs from the leader's (`gymTrainers`), so a species in the middle of a leader's team also meets
the player in the hall; and Luxtrik anywhere in Zia's team was a wall at every level tried. The partners of the First Day join one level
under their evolution (Glimfin's is 18, not 16), and the reward's Rare Candy is that level.

## The words (2026-12-24, voice: `.design/voice.md`)

- `.design/additions/flavor.js` holds all 187 Dex pages and `.design/additions/texts.js` what moves, abilities, held items, orbs, goods and
  pass rewards say. Both win over the legacy rows. `migrate` stops on a page over 240 characters, on a long dash and on a name the game
  does not have, so a retired species or move takes its text along. A new species may keep its `flavor` in `species.js`.
- A move's text is one picture plus its effect, made from the move's own numbers. It no longer repeats type, power, accuracy and PP: every
  place that shows the text shows those beside it.
- Texts that promised something the rules do not do, now true: the Lure doubles encounters (it said three times), a Repel only keeps weaker
  Ewamon away, HM Cut and HM Strength name every type that can do the work, the Mythos Orb is worth six Spark Orbs on an alpha, the
  Escape Rope also works on the road.

## Leaders' halls (2026-12-24, SPEC §3.26)

`data/halls.ts` holds the twelve rules, their words and what each leader says about theirs. The words are tested against the numbers
(`halls.test.ts`), so a change to one without the other fails.

Balance, 120 simulated climbs a player (`hall-rates`, the climb simulation with the rules off and on; newcomer within two tries, careful at the
first): Mira 86 / 73 to 86 / 72, Karn 79 / 93 to 76 / 92, Maren 96 / 91 to 93 / 80, Zia 75 / 93 to 73 / 94, Petra 84 / 91 to 86 / 89, Nyx 69 / 83 to
66 / 70, Rell 76 / 89 to 78 / 85, Sylvane 92 / 93 to 89 / 89, Veil 66 / 90 to 73 / 98, Aurelia 92 / 89 to 83 / 87, Kirei 94 / 85 to 85 / 75, Zeon 68 / 47
to 65 / 60. All inside the bands of `climb-sim.test.ts`, so no team and no level was touched. The simulated player knows the rules as well as the
leaders' own policy does and no better: it never switches to dodge the tide or saves a move for the third coil. A real player who does has it
easier than these numbers.

A rule belongs to a person, so the leaders' halls keep it for the rematch. The hall's own trainers fight without it: they are the quiet
before it, and the climb's arrival levels stay what they were.

## Zone surfaces, faster and in slices (2026-12-24)

`buildZoneSurface` runs on the browser's main thread and froze the game for a tenth of a second to a second per zone. The build is the
same to the bit (every digest, plan, interior and committed heightfield), 2 to 16 times faster, and can be spread over frames.

What was slow: every sample measured its distance to every segment of a lift, lake or road; every scatter point and every cell of the
interior grid (built up to four times) did so for all roads and buildings; the noise looked up its lattice per sample; the region raster
asked all 33 sites 0.8 million times.

Why each skip is exact:

- Nearest distance: compare squares, one root at the end (sqrt is monotone and correctly rounded). Not for a road's profile height: two
  squares can round to one distance, and then the first segment keeps the sample, so `strokeSegment` compares the roots.
- Lifts and lakes (`distanceSteps`): a distance changes by at most the step taken, so the value at the centre of an 8 x 8 block says
  whether the whole block is surely outside, surely at full height, or which few segments can be nearest. Bounds carry 1e-6 m of slack.
- Roads (`roadIndex`, `roadWithin`): the layout only asks "closer than t?", so the segments near a 4 m square answer it. A new question
  farther than `ROAD_REACH` still works (it reads all segments), only slowly.
- `within` replaces `Math.hypot(..) < r` by squares and asks `Math.hypot` itself when they agree to nine digits.
- Noise and region raster: row by row, the same operations in the same order, with the column's part worked out once.
- Scatter and interior tests are pure yes or no, so their order is free: cheapest first. No RNG draw moved.

Slices: `zoneSurfaceSteps(id)` is a generator with the value of `getZoneSurface(id)`; both run the one build and share the memo. Rule for
new work in the build: put loops over samples in a plain function that does a few rows, and `yield` in the generator between calls. A
Dreamrift floor or den chamber is still one step (its generator tries whole drafts), about 35 ms.

Build time in ms (smallest of 12 runs before, 90 after, the two alternating on a busy machine) and the longest slice:

| zone | before | after | longest slice |
|---|---|---|---|
| mirevale | 342 | 26 | 1.0 |
| mire_route | 119 | 34 | 1.1 |
| cinderhold | 390 | 29 | 0.9 |
| ash_route | 84 | 27 | 0.9 |
| saltmourn | 167 | 19 | 0.8 |
| tide_route | 81 | 27 | 1.8 |
| stormrook | 121 | 17 | 0.8 |
| galvan_route | 106 | 32 | 0.9 |
| marrowdig | 276 | 20 | 1.0 |
| deepcut_route | 129 | 30 | 1.2 |
| vesperveil | 238 | 22 | 0.9 |
| hollow_route | 82 | 24 | 1.1 |
| forgewall | 314 | 20 | 1.0 |
| siege_route | 102 | 26 | 1.1 |
| skyrend | 199 | 20 | 0.9 |
| ascent_route | 104 | 36 | 1.0 |
| solenne | 148 | 18 | 0.8 |
| eclipse_shrine | 36 | 16 | 0.9 |
| umbral_observatory | 43 | 20 | 0.9 |
| celestial_spire | 61 | 21 | 0.9 |
| the_rift | 55 | 18 | 0.9 |
| ewa_utopia | 1032 | 117 | 2.7 |

The first build in a fresh process, before the engine has compiled the code, takes longer: 80 to 260 ms for an ordinary zone and 340 to
470 ms for `ewa_utopia` (before: 170 to 920 ms, and 3.3 s), its longest slice 8.5 ms and 11.5 ms.

## The bells of Skyrend (2026-12-24)

- `data/windRound.ts` imports only types, because `interiors.ts`, `flags.ts` and `data/quests.ts` read it; everything that needs a heightfield is in `windRound.ts`.
- The seven places were searched, not drawn: of 12,000 sets of seven natural spots, with a wind that turns every 6, 7 or 8 s, the ones where the nearest bell first is a fifth slower than the best order. Move one and
  run `wind-round.test.ts` (server).
- Ottla is a redress of house 2 (`withSpinner`), so no hall moves. The server knows her by `ROUND_SPINNER`, like the four of Team Ewamon HQ.

## The lighthouse line #188 to #190 (2026-12-25)

- `periwick` (66 / 62 / 74 / 30, 0.4 m) evolves at 23 into `glowhelk` (88 / 88 / 100 / 38, 1.4 m) and at 38 into `beaconch`
  (120 / 116 / 130 / 34, 3.2 m, a Tank of 400): the first Water/Fire family, a sea snail that builds itself into a lighthouse. Existing
  moves only, no battle form, no signature move. Dex 172 to 174 (after the ink-brush line), so the legendaries and mythicals moved up
  three (the legendaries start at 175, the Elemutt line is 187 to 189, kelvyre 190).
- **Long Watch**, the line's first ability (`.design/additions/abilities.js`; the other is Solid Rock): `statusImmunity` for sleep and
  confuse, `modifyAccuracy` x 1.2 on its own moves. Both hook kinds existed, so core and the fuzz digests do not move. ABILITIES goes
  32 → 33.
- `periwick` spawns on tide_route (`uncommon 5`, any time, L11 to 15, land). tide_route now has 14 species, the cap. In Ewa Utopia the
  Mirrorlake has periwick (uncommon), glowhelk (rare) and beaconch (fine, at night).
- tide_route already bound 8 atlases, its cap, so the sprite planner paired four atlases again to give `periwick` a place. No duplicate,
  and every ecosystem migration route still draws (client `ecosystem-sprites.test`).
- 190 species, 93 families, 103 directly placed, 79 of the families complete by level; 201 moves as before. The "all species" achievement
  target is 190.
- Shiny: `SHINY_TUNING` periwick (hue 162, saturation 1.3, lightness 1.1), a coral snail with a turquoise stripe and an ice-blue lamp. The
  derived shift (-100) gave a green snail. Violet (hue 30 to 45) was the other candidate: good in the world, but the DOM's
  `hue-rotate` made its lamp lime and left its body close to the plain blue. Re-deriving `shinyDerived.ts` moved no other family.

## Gampire #191 (2026-12-25)

- `gampire` (86 / 84 / 86 / 116, 372 in all, 1.1 m, rare): an umbrella that is a bat, a single stage, the first Water/Flying species. Water
  Absorb / Swift Swim, existing moves only, no battle form. Dex 175 (after the lighthouse line), so the legendaries and mythicals moved up
  one: the legendaries start at 176, the Elemutt line is 188 to 190, kelvyre 191.
- It spawns on galvan_route (`rare 3`, any time, L16 to 20, land), which now has 11 slots and 10 species. In Ewa Utopia it is in the
  Thunderhead (rare) only while it rains.
- `data/wildlife.ts`: the rain dance of galvan_route is danced by Gampires (it was ampmite), and a curious one follows walkers there.
- galvan_route already bound 8 atlases. The sprite planner's own answer moved rimeidol and wooltug out of their migration targets, as it had
  for corvlet, tuskling, joeyjab and dondon, so the build was steered by hand (sprite-pipeline README, "Steering a plan by hand").
- 191 species, 94 families, 104 directly placed, 80 of the families complete by level; 33 abilities and 201 moves as before. The "all
  species" achievement target is 191.
- Shiny: `SHINY_TUNING` gampire (hue -46, saturation 1.15, lightness 1.02), a cherry-red umbrella over a steel-blue bat; the derived shift
  (53) gave a lime one.

## The kettle line #192 and #193 (2026-12-25)

- `marmug` (72 / 58 / 78 / 42, 250 in all, 0.4 m) evolves at 40 into `marmettle` (108 / 104 / 118 / 52, 382, 1.3 m): the first Water/Steel
  family (only kykaiser's Tenjin form was). Existing moves only, no battle form, no signature move. Dex 176 and 177, so the legendaries
  and mythicals moved up two: the legendaries start at 178, the Elemutt line is 190 to 192, kelvyre 193.
- **On the Boil**, the line's ability (`.design/additions/abilities.js`): `typeImmunity` for Fire with `raiseStat` atk 1, the shape of
  Lightning Rod. What melts another steel creature is what a kettle is for. Both hook parts existed, so core and the fuzz digests do not move. ABILITIES
  goes 33 to 34. The other ability is Natural Cure on the pup and Long Watch on the kettle: it is the lookout, the pup is asleep.
- `marmug` spawns on ascent_route (`uncommon 5`, any time, L35 to 39, land), which now has 13 slots and 12 species. In Ewa Utopia the Glacier has
  marmug (uncommon) and marmettle (rare).
- `data/wildlife.ts`: a herd of Marmugs grazes on the Ascent, and the road crossing at sunrise there is a Marmettle with its young (it was bloomdrake, which still fights
  the duel).
- The herd's `lead` is a Marmettle: it always keeps the watch, and the client lets it whistle when somebody starts the climb.
- `data/mugs.ts`: Skyrend's house 1 is a kitchen (a redress: no pocket moves), and one of the twelve mugs on the board is a Marmug asleep (`ambientCreatures.ts`, `asleep`, `among`). In a hall
  a standing creature may be 0.4 m tall, the lens is close by.
- 193 species, 95 families, 105 directly placed, 81 of the families complete by level; 34 abilities, 201 moves as before. The "all species" achievement target is 193.
- Shiny: `SHINY_TUNING` marmug (hue 168, saturation 1.15, lightness 1.05), a copper kettle round a blue marmot.

## One thing to do in a gym town (2026-12-25)

- **The ring anvil** (`data/ringForge.ts`, `ringForge.ts`): the order of `RING_TEMPERS` is in saved rings, so it only grows at the end. `ringPar` searches every way to strike an order; the test holds what each costs from crown to
  foot beside the best, because an order whose two numbers are equal has no riddle in it.
- **The night line** (`data/nightLine.ts`, `nightLine.ts`): move a post and look at `nightLine.test.ts` first. The layout was picked so that the nearest lamp first is a quarter longer than the best, and so that the reel does run out for whoever goes the
  long way round. `lineBest` tries them all once (some thousands of paths, a few ms) and keeps the answer.
- Quests of this kind start with the first thing somebody says, not with `reachZone`: a trainer who logs in inside the town never crosses into it, and the step would stay open.

## The walk home in Vesperveil (2026-12-25)

`data/homeward.ts`, `homeward.ts`, `scenes/vesperveil.ts` (`.design/vesperveil.md`, SPEC §3.37).

- **Seven signs at seven doors** are the lines and points of the smallest projective plane: any two signs share exactly one door. Give a door another sign and the riddle breaks for three others; `homewardProblems` says which.
- **`homewardStep` writes into its argument** and is called twenty times a second by the room and every frame by the client. It hands out one crumb every half metre and drops each when the lantern has passed it.
- **`turned`**: whoever presses `E` at the hook is looking at the lantern. Looking counts from the first moment they do not.
- `lightTonight` goes by the day: a seventh light for the rota means a seventh door without another light, or `homeward.test` complains.

## Voltaura is back (2026-12-27)

- `.design/additions/retired.js` no longer names voltaura or Sparking Grace; `patches.js` pins the move at 39 again, `heights.js` gives 2.0 m, `flavor.js` and `texts.js` have new pages.
  `teamReplacements` keeps its row: Stellaria stays on Warden Aurelia's team, so the league and the story walk's fights are the ones they were.
- The static stands at (78, 78) on galvan_route, more than 60 m from vespera and raikitsune. A static feeds the sculpt's clearings, yet this spot moves nothing: the zone's heightfield is byte-identical.
- It takes dex 181 (its place in the legacy rows, before voidraxis). 194 species, 96 families, 202 moves, 11 statics, 17 legendary flags; `ach_dex_130` asks for 194.
- It is not a roamer: a new row in `ROAMERS` would change which season is whose.

## Bring the colour back (2026-12-27, SPEC §3.38)

`recolourProblems` checks more than positions: it walks the story from all beats done to the end and asks at each step whether the person is there. The first version sent the player to Varn, who had left the Observatory in Act 3, and no test saw it.

## Wonder Guard retired (2027-01-01)

- `.design/additions/retired.js` takes `abilities` too: the generator drops the row and takes it off every species, and throws when a species would have none left. Lumyth, Voidraith, Mismagmen and Yasprime have one ability now. A saved creature needs a migration beside it (persist 0051).

## Voidraxis Tenjin and Big Bang (2027-01-01)

- The form and its `signatureMove` are a patch on a legacy row (`patches.js`), the move is in `moves.js`; 203 moves. Big Bang has no chance effect: it goes through a raised Defense (`pierceDef`, as Chainbreaker).
- The multiplier is in the move and not in the form: base speed is 192 already, so the form keeps the plain Tenjin numbers.
- Only whoever knows Rift Collapse can play it (L39, and every wild Voidraxis at L65 knows it).
