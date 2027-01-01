# Sprite-accuracy pass over the 3D models (started 2026-10-28)

Goal (the user): every model an almost exact copy of its sprite. Method: `MODELLING.md` (the brief every modelling
agent follows), `src/measure.mjs` (gridded sheet + palette + traced outlines), `src/compare.mjs` (silhouette IoU),
lib.scad's new helpers (`plate`, `slab`, `pp`, `ppBack`, `prism`, `lathe`, `fromSheet`, `eye(lid_dir)`). OpenSCAD
2026.10.27 snapshot lives in `.cache/openscad/openscad.com` (set `OPENSCAD` to it; the installed 2021.01 cannot build).

Retired (2026-12-10): galaxion, glacinid and voltaura left the game for the new legendary trio (titanox, vespera,
necrion). Their scads, rigs, GLBs and `frames.json` / `rig-parts.json` / `index.json` rows are gone; the lists below
are the record of their time (voltaura is back since 2026-12-27 with a sculpt of its own, last row of this file). The new trio was modelled and rigged the same day (below, "The legendary trio").

## Order

Body-plan lists in `.cache/plans.json`, the agent batches in `.cache/batches.json` (regenerate with
`node .cache/batch.mjs`). Order: bipeds A, bipeds B, quadrupeds, birds, floaters, serpents + fish + insects, and the
six already rigged (flowbot, joeyjab, moflame, puffinch, malice, serpyre) last. Do NOT message the animation /
rigging sessions (the user, 2026-10-29): no reports, no coordination messages.

## State (2026-10-29)

- Model: from 2026-10-29 the modelling agents run on Opus 5.5 at high effort (the user's call), not Fable.
- Done and reviewed: smellduck, bloomduck, scalewisp, rexaloft, dustcub. The WIP commit 8e76f7fc holds the
  half-reworked bipeds A scads from the cut-off Fable agents.
- Running (Opus, launched 2026-10-29 15:40): bipeds A1 to A7, all 34 ids (see the batches below).
- Not started: bipeds B, quadrupeds, birds, floaters, serpents + fish + insects, then the six rigged last.

## Finishing a wave

1. Look at every `previews/<id>.png` (repo root); send a miss back to an agent with the brief.
2. `node src/build.mjs --frames --all` (concurrent builds can drop a frames.json entry), `node src/build.mjs --index`.
3. Stage only `tools/creature-models/scad/<id>.scad`, the GLBs, `index.json`, `frames.json`, the tool files
   (`src/measure.mjs`, `src/compare.mjs`, `MODELLING.md`, `PROGRESS.md`, `scad/lib.scad`), never `git add -A`; the
   rigging session has uncommitted work in `rigs/`, `src/rig.mjs`, `glb/` and the render package.
4. `pnpm check` before a commit to main (close any headless Chrome first).

## Sprite-match wave (started 2026-11-03)

The user's bar this time: Flowbot, Joeyjab, Malice, Glowtent and Toxiveil look almost identical to their sprites; every
other model must get there, face first (eye count, size, colour, expression; head shape; mouth; ears; horns;
markings). Known miss: Clementar had one eye (the far eye was modelled as a wink line). Each fixed model is rebuilt AND
re-rigged (its `rigs/<id>.mjs` parts, pivots and eyeKit follow the new scad), then checked in the sandbox
(`?demo=rig&species=<id>`) over headless Chrome. The per-agent brief is `sprite-match-brief.md` in the session notes
folder; its content: MODELLING.md for the scad, ANIMATING.md for the re-rig, one headless Chrome per agent on its own
CDP port against one shared sandbox.

Survey (2026-11-03): all 204 scads rendered next to their sprites (OpenSCAD, the preview camera). Tiers:

- At the bar, leave: flowbot, joeyjab, malice, glowtent, toxiveil.
- Close, face or detail fixes: augurvane, bloomduck, bramblecub, brookrawl, castlemaw, castlemaw_rage, cindercap,
  coldplate, corvlet, craterhulk, cryptorb, darkone, devourest, dreadmaw, dreambud, dunevenom, elemutt, gemknight,
  glimfin, gnashfin, gravelwisp, gustling, hoarfrowl, kindlegrub, kelvyre, leafcoon, lumistar, meteorb, moflame,
  mossling, mudbub, mufflo, nerohat, puffinch, pyremoth, pyrothal, ravenmourne, rexaloft, scalewisp, scorpit,
  seedrift, serpyre, smellduck, sproutgrub, starwhim, tombdune, trenchtusk, tuskling, twinklit, umbrit, wickling,
  wooltug, yahit, zaptus, dustcub, badlander, infernomorel, infernomorel_majin.
- Big misses (silhouette, pose, proportions or the face read as another creature): everything else, notably
  abysspark(_tenjin), acier(_majin), alloylark, ampmite, aonred, archonosis, astaroth, auroracle, bankaiser, berkest,
  blighthex, blizzhowl, blizzraak, bloomdrake, bloomsprite, blossomsail, bogmaw, briarvaunt, budwing, burrowyrm,
  caldermole, chrysotox, cirrileap, clementar(_majin), coalette, darkyon, dunescale, embrock, fedoraith, fennorange,
  fibrostis, flampling, florasage, frofloe, galeforth, geoboxer, glaciarm, glacifang, glacinid, glimmereen(_tenjin),
  glimp, grubolt, gustuff, hexroach, hollowmane(_rage), hollowolf, hyoryu(_majin), ignispectre, ironcarab, katamute,
  lawlander(_tenjin), luxtrik, lumyth, magmolith, mantleaf, mesadrake, miscarmen, mismagmen, moblaze, murkrat,
  murmink, nebucloak, necrogeist(_majin), nettlewisp, noxmyth, pebblit, pebfist, petraptor, pyrecap, raidori(_tenjin),
  raikitsune, rambull, the six ravatars, resilian, resilith, resilithorn, rimeidol, rimetusk, ripshell, rivetalon,
  roobrawler, scraphog, shagtusk, shalewing, shardling, shiveruff, slushpup, snapling, snowlet, solpyre(_tenjin),
  stellaria, stormchick, sunjaw, thornback(_tenjin), thundrix, tidalfang, tidespine, toxshade(_majin), tsunamite,
  ultraze, veilpup, velvetomb, venobulb, verdatide, voidraith, voidraxis, voltaura, voltide, vysion, wraithtide,
  yaschamp, yasprime, zenryu(_majin), abyssrake, badlander_majin, gemknight_tenjin, kygra, kykaiser(_tenjin),
  lithokrysm, prismolith.

First batch (one per body plan, shown to the user before the rest): clementar, fennorange, burrowyrm, glimp, snowlet,
blizzhowl. Remodelled, re-rigged (no warnings), checked in the sandbox; snowlet and blizzhowl took a second pass
(spike-cone fur read as a blowfish / a spiky disc: use soft lobes and pillow tails, not cones). Not committed yet:
waiting for the user's go on the direction (2026-11-03). Front IoU: clementar 0.74, fennorange 0.81, burrowyrm 0.83,
glimp 0.88, snowlet 0.83, blizzhowl 0.74. Known leftovers: fennorange's tail is a flat slab, burrowyrm's eyes are
smaller than drawn, blizzhowl's tails shade grey in the OpenSCAD preview (pale blue in game).

Pool (from 2026-11-03, the user's go): six Opus agents at a time, one creature or one family each, queue and state in
`sprite-match-queue.md` in the session notes folder. Agents check rigs on a no-HMR sandbox (`EWA_SANDBOX_NO_HMR=1`,
port 5192); eight at once overloaded the machine. Shared JSONs are staged per id by content at each commit.
Committed: abysspark, abysspark_tenjin, acier, acier_majin (modelled from the 2026-11-03 four-armed redraw), alloylark,
aonred, archonosis, astaroth; ampmite, auroracle, bankaiser, berkest, blighthex, blizzraak, bloomsprite; bloomdrake, blossomsail, bogmaw, briarvaunt, chrysotox, clementar_majin; budwing, caldermole, cirrileap, coalette,
darkyon, dunescale, embrock, fedoraith, fibrostis; flampling, florasage, frofloe, geoboxer, glaciarm;
galeforth, glacifang, glimmereen, glimmereen_tenjin, grubolt, gustuff, hexroach; glacinid, hollowolf, hyoryu,
hyoryu_majin, ignispectre, ironcarab; hollowmane, hollowmane_rage, katamute; lawlander, lawlander_tenjin, luxtrik; lumyth, mesadrake; magmolith, mantleaf, miscarmen; mismagmen, murkrat, murmink; moblaze, nebucloak; necrogeist, necrogeist_majin, noxmyth, pebfist; nettlewisp, pebblit; petraptor, raikitsune; pyrecap; raidori, raidori_tenjin; rambull, resilian, resilith, resilithorn; ravatar, ravatar_avatar; ripshell; rivetalon, shagtusk, rimetusk; rimeidol, roobrawler; ravatar_air, ravatar_earth; scraphog, shalewing; ravatar_fire, ravatar_water; shardling, shiveruff; snapling, stellaria; slushpup, stormchick; solpyre, solpyre_tenjin, sunjaw; thornback, thornback_tenjin, thundrix; tidespine, tidalfang, tsunamite, ultraze, velvetomb, venobulb; veilpup, toxshade, toxshade_majin; voidraith, voltide; verdatide, voltaura; voidraxis, vysion; wraithtide; abyssrake, kygra; gemknight, gemknight_tenjin.
Zenryu and zenryu_majin are being done in the user's own session "Zenryu model and majin form" (2026-11-11); this
wave skips them.
Polish later: auroracle (tails smooth, sausage-like), ampmite (legs a bit stilt-like), chrysotox (strands read as flakes),
briarvaunt (solid where the art is speckled and see-through), cirrileap (cloud reads as a pile of spheres),
coalette (face a bit cute), darkyon (flame hem an even crown band), fibrostis (strands faceted, crystal-like), frofloe (tail a bit tube-like),
geoboxer (plates read as pebbles, not flat slabs), galeforth (wing shoulders a bit square),
glacifang (body a bit lumpy), gustuff (legs thin vs the fluffy stubs), hollowolf (tail tip chunky), hyoryu + majin (head small),
ignispectre (robe tatters stiff), katamute (head still a touch small), lawlander + tenjin (heads a bit small), lumyth (side locks stiff tubes), mesadrake (mesas clean cylinders),
magmolith (tail curl small), miscarmen (head blockier than the soft blob),
mismagmen (brim droops less), murkrat (smoke a smooth mass, not wisps), murmink (back mane blobby),
moblaze (flame tongues part into strokes, not one blaze), noxmyth (shadow strands thin), nettlewisp (tail tuft like a pinecone),
pebblit (far fist reads as two balls), raikitsune (tails smooth vs ragged fur), pyrecap (smoke smooth vs ragged), raidori_tenjin (mane locks chunky), rambull (back wool locks like pebbles),
resilithorn (legs tube-like, body turtle-round), ravatar (tail a slab vs bushy), shagtusk + rimetusk (backs snowier than the art), rimeidol (strands like stacked feathers),
roobrawler (legs a bit tube-like), ravatar_air (cloud tail a flat slab), scraphog (shell a bit turtle-round), ravatar_water (wave tail a thick tube), shardling (limbs puffy),
shiveruff (smile shallower than the art), snapling (legs a bit long and smooth),
stellaria (cape hem even vs curling), slushpup (eyes a bit panda-like), stormchick (tufts faceted), solpyre + tenjin (body a bit barrel-like),
sunjaw (mane faceted), thornback + tenjin (thorns small, leaves smooth),
thundrix (wing arm a smooth rod), tidespine (head long and flat), velvetomb (hem clouds still beady),
ultraze (chrome bands plain rings), veilpup (mane locks faceted, a bit small), toxshade + majin (still lower and wider than the upright art), verdatide (shell a smooth panel dome),
voltaura (wings greyish, not glowing), voidraxis (mane thinner than the art),
vysion (arms thin tubes, abs bubbly), wraithtide (smoke strands like tentacles from behind), kygra (plumes flat boards), gemknight + tenjin (cape lobe top a flat edge, limbs blocky).
Note: the four ravatar relic forms import rigs/ravatar.mjs, whose API changed with this remodel; all four are now
redone on the new API (2026-11-06).
Note (lawlander agent): lib.scad ppBack() seems to turn 150 deg where the back render needs 210 deg; back-sheet
outlines land wrong with it. Use prism() with the mirrored back outline until it is checked.

## Close tier and the last wave (resumed 2026-12-04)

The per-agent brief is now in the repo: `SPRITE-MATCH.md` (the earlier copy lived in a session notes folder and was
lost). OpenSCAD runs again (the Application Control block is gone), so Yasprime was re-rigged on its remodel.
Shared sandbox: `EWA_SANDBOX_NO_HMR=1 npx vite --config vite.sandbox.config.ts --port 5192 --strictPort` in
packages/render; each agent its own headless Chrome on CDP 9451 to 9456. Six agents at a time.

Last wave (remodelled 2026-11-11, uncommitted through the crash): kykaiser, badlander, badlander_majin, yaschamp,
lithokrysm, yasprime and the zenryu pair (from the user's own Zenryu session) read right; their rigs get one parts
check. kykaiser_tenjin (barrel body, hood head) and prismolith (colours inverted, pile of spheres) go back for a redo.

Close-tier queue, one agent job per line (families together):

1. corvlet, augurvane, ravenmourne
2. smellduck, bloomduck, mudbub
3. castlemaw, castlemaw_rage, bramblecub
4. cindercap, infernomorel, infernomorel_majin
5. craterhulk, meteorb, cryptorb
6. dreadmaw, gnashfin, glimfin
7. dreambud, starwhim, lumistar, twinklit
8. dunevenom, scorpit, darkone
9. gravelwisp, tombdune, devourest
10. gustling, puffinch, hoarfrowl
11. kindlegrub, pyremoth, elemutt
12. leafcoon, sproutgrub, seedrift, mossling
13. mufflo, wooltug, tuskling, trenchtusk
14. pyrothal, serpyre, moflame
15. rexaloft, scalewisp, dustcub
16. umbrit, wickling, yahit, zaptus
17. kelvyre, nerohat, brookrawl, coldplate

18. starwhim second pass (side-on striding deer, not front-facing)

State (2026-12-05, stopped by the user): committed the whole last wave (kykaiser + tenjin, prismolith, badlander +
majin, yaschamp, yasprime, lithokrysm, zenryu + majin) and close-tier jobs 1 to 11 except starwhim (dreambud is in,
starwhim waits for job 18), plus dunevenom and darkone after a second pass. Four agents stalled together (a stream
outage) and two were stopped: jobs 12 to 17 are half done and NOT committed. Their scads, rigs and GLBs in the
working tree may be mid-edit: rebuild each, look at its preview, and redo or finish the job before committing
(job 12 leafcoon/sproutgrub/seedrift/mossling, 13 mufflo/wooltug/tuskling/trenchtusk, 14 serpyre/pyrothal/moflame,
15 scalewisp/rexaloft/dustcub, 16 umbrit/wickling/yahit/zaptus, 17 kelvyre/nerohat/brookrawl/coldplate; starwhim's
files are also changed but uncommitted). Commit shared JSONs per id by content (frames.json, rig-parts.json,
index.json), never whole. `rig-parts.json.60164.tmp` is a leftover of the 2026-11-11 crash.

Polish later (close tier, 2026-12-04): kykaiser_tenjin (swords flat plates, mane darker than the art), prismolith (plates uniform hexagons, honeycombed limbs), smellduck + bloomduck (back drawings differ: crest sideways, wings spread), mudbub (arms tube-like), corvlet (bib scales vs chevrons), augurvane (wing plates flat, crest blades cone-like), ravenmourne (cloak front smooth vs feather tiers), castlemaw (face paint only on the camera side, back locks in rows), bramblecub (long and low vs the chunky cub), craterhulk (craters flat dots vs lit dishes), cryptorb (shards blockier, no hairline streaks), cindercap (spots hard-edged), infernomorel + majin (flame tongues faceted, crystal-like; smoke puffs round), gnashfin + dreadmaw (fins flat slabs, dreadmaw charm reads as a Y), glimfin (front-on ball with flat cutout fins vs the art's turned fish body), scorpit (bulb lime a smooth cap vs flame licks, abdomen caterpillar-like), dreambud (face slightly off-centre), lumistar (robe a bit cone-like, halo in front of the top point), twinklit (back sparkles faint), gravelwisp (hood a smooth gourd, hard straight sand/lilac split, scarf a neat roll), tombdune (ooze arms smooth tubes), devourest (wing gradient in three flat bands), puffinch (ribbon tails thin bands), gustling (wings smooth pads), hoarfrowl (ears cone-like, breath a tube), darkone (shoulder wisps smooth, mist small), dunevenom (legs planted low read spider-like), kindlegrub (flame stacked layers from the side), pyremoth (body a smooth egg vs ragged fur), elemutt (bun lumpy vs swirl, knee rocks nuggets).

## Game-stance rework (2026-12-09)

The user stopped the 1:1 pose copying: the models take the sprite's look but stand in a game stance (facing -Y, body
along Y, head straight ahead with both eyes, roughly symmetric rest pose; drawn actions belong to the clips). The rule
is in `MODELLING.md` "Stance" and `SPRITE-MATCH.md`; the check is `node src/stance.mjs <id>` (sprite, straight front,
top-down). An audit of all 204 scads from the front and from above sorted them: about 140 stand right already; the
jobs below rebuild the rest, base before forms. "pose" = the body is side-on, diagonal or lopsided; "head" = only the
head and face are turned; "finish" = half-done when the wave stopped (files may be mid-edit, check against HEAD).

1. abysspark, abysspark_tenjin, voltide (pose)
2. tidalfang, abyssrake (pose)
3. alloylark (pose), rivetalon (head)
4. budwing, bloomdrake (pose)
5. smellduck, bloomduck (pose)
6. bramblecub, briarvaunt (pose)
7. burrowyrm, glacinid (pose)
8. coalette, caldermole (pose), embrock (head)
9. gnashfin, dreadmaw (pose)
10. grubolt, ironcarab (pose)
11. veilpup, hollowolf (pose)
12. hyoryu, hyoryu_majin (pose)
13. kelvyre (pose, finish), murkrat (pose)
14. kygra, kykaiser, kykaiser_tenjin (pose)
15. sproutgrub (head), mantleaf (pose)
16. serpyre (head), pyrothal (pose)
17. raikitsune, auroracle (pose)
18. scalewisp, rexaloft (pose; rexaloft also thin tubes)
19. rimeidol (pose), velvetomb (head)
20. tidespine, tsunamite (pose)
21. voidraxis (pose), starwhim (pose, finish)
22. moflame (pose, finish), moblaze (head)
23. corvlet, augurvane, galeforth, archonosis (head)
24. umbrit, voidraith, wraithtide (head), wickling (head, finish, barrel body)
25. slushpup (head), brookrawl, coldplate, nerohat (finish)
26. tuskling, trenchtusk (finish; tuskling one shaggy mass, trenchtusk flat crescent tusks and riveted plates)

**Status: all 26 jobs done and committed (2026-12-09)**, one commit per job, titled "creature-models: game stance,
... face forward". Each model was rebuilt, checked with `stance.mjs`, re-rigged, checked from four sides with
`RIG_PARTS=1` and shipped from a plain re-rig. Side-on art lands at a lower IoU by design (hyoryu 0.48, tidespine
0.45, pyrothal 0.47, kygra 0.52 front). Velvetomb took a second pass to centre the body as well as the mask.

What still differs after the rework (open for a polish pass, none of it stance):
- kelvyre (tail smaller than the drawn hook), murkrat (smoke cloud lumpy beads)
- brookrawl (rounder, plainer stone), coldplate (fewer bronze plates), nerohat (fingers only just reach the ground),
  slushpup (breath reads like a beard of puffs)
- voidraxis (narrow at the 3/4 camera), starwhim (mane split into even locks)
- moflame (flames dull and lumpy, head boxy), moblaze (stripes on one flank, fan tongues blocky)
- tuskling (fur tufts read as shards), trenchtusk (head small and boxy, tusks upright)
- umbrit (neck seam ring), wraithtide (smoke narrow from the front), wickling (flame tongues horn-like)
- alloylark, rivetalon (legs long and straight vs the drawn crouch)
- abysspark line, voltide (short and blocky at 3/4, eyes under the brow from the front)
- tidalfang (sail a thin edge from the front), abyssrake (narrow, coils smaller than the art's)
- budwing, bloomdrake (flower behind the near wing), smellduck (tail hidden at 3/4), bloomduck (petals thick)
- bramblecub (tail hidden from the front), briarvaunt (plume a sliver from the front)
- burrowyrm (muzzle short), glacinid (busy coral mass at 3/4)
- grubolt (tail roll hidden behind the shell), ironcarab (legs long and spidery)
- gnashfin (tail fin hidden at 3/4), dreadmaw (arms boxy, anchor hidden at 3/4)
- coalette (flames card-like), caldermole (dorsal flames thin from the front), embrock (crescent blocky)
- veilpup, hollowolf (mane reads as crystal spikes, not the drawn soft white sweep)
- sproutgrub (face small at 3/4), mantleaf (wings slope like a roof, arms pole-like)
- raikitsune (tails round and plain), auroracle (plumes smooth pillows, grey from behind)
- serpyre (snout end-on from the front), pyrothal (fighting crouch gone, torso narrow)
- hyoryu, hyoryu_majin (narrow at 3/4, blade hidden, darker than the bright ice art)
- kygra (head small vs body), kykaiser (tail edge-on from behind), kykaiser_tenjin (halo high)
- rimeidol (frost mass becomes thin bands), velvetomb (streams thin from the front, flank clouds lumpy)
- scalewisp (frond behind the right wing at 3/4), rexaloft (horn loop closed, frill flat pale green)
- tidespine, tsunamite (sail and fan narrow at 3/4)
- corvlet (cowl point a cone from the front), augurvane (wings flat plates), galeforth (crest small and grey vs the big
  cream sweep), archonosis (tail a column under the hem)

Tooling notes from the agents: `src/check/views-steps.mjs` defaults (DIST 5, W 600, CY 0.6) can frame the scene
without the creature (`DIST=7 W=500 CY=0.1` works); parallel rigs race on the shared `rig-parts.json` (re-run fixes
it); `compare.mjs` counts the sprite's watermark star.

Polish notes from the close tier (still open, not stance): seedrift (lobes faceted), mossling (moss flat patches),
sproutgrub (paws round nubs), scalewisp (teal dark), rexaloft (thin tubes, wings navy), dustcub (bandana tails thin
rods), umbrit (hood and cloak stack like a pillar), wickling (barrel body), yahit (arms thin), zaptus (tuft cone-like),
serpyre (mane blades even), pyrothal (limbs tube-like), mufflo (lump seams), wooltug (back lumps like tiles).
Possible `lib.scad` bug reported twice: `ppBack()` uses 150° where the back render needs 210°.

## The legendary trio (2026-12-10)

New models for the Body, Mind and Soul legendaries, from the front and back sheets in
`.design/imagegen/concepts/body-mind-soul/`, in the game stance (symmetric, facing forward, both eyes showing). Each
has the full clip contract plus its own fidgets; each was checked from four sides with `RIG_PARTS=1` and filmed with
`src/check/video-steps.mjs` (front three-quarter, `DISTS 7`, `CYS 0.375`).

| id | triangles | IoU front / back | joints | clips | fidgets |
| --- | --- | --- | --- | --- | --- |
| titanox | 24,122 | 0.72 / 0.73 | 25 | 13 | idle_look, idle_roar, idle_strain |
| vespera | 23,036 | 0.59 / 0.59 | 35 | 13 | idle_look, idle_ring, idle_steeple |
| necrion | 23,488 | 0.60 / 0.57 | 43 | 12 | idle_rattle, idle_flare |

- **titanox**: a big body of many parts, so the scad sets `$fa 12`, `$fs 1.3` and uses its own coarser `e()`,
  `spk()` and `bl()` (the first build was 55k triangles). The broken wrist chains are their own joints and hang plumb
  in every pose (`hang()`, see ANIMATING.md); the pauldron eyes have lids. The attack is a two-fisted hammer blow.
- **vespera**: the four forearms float free in their gold halos, each on its own joint (halo, hand, claws), so they
  orbit and reach on their own; the brow sigil and the core glow.
- **necrion**: each of the four rings has its own joint and follows its bracer, so the chains never tear; the flame
  hair, six tendrils and the wisp tail are segmented. The seams left rigid touch only (chain links, tail tongues
  under the skirt).

What still differs from the art (open for a polish pass):
- titanox: a little slimmer all round than the drawn bulk (width x0.87); the wrist chains hang shorter than drawn.
- vespera: the head is rounder and plainer, the claws simple, the halos deeper; the rings cross the face in fidgets.
- necrion: the flames are flat plates with a lighter stripe, not soft; the tail is shorter and sweeps less; the
  ribcage reads as stacked hoops; the pauldrons are rounder than the drawn angular plates.

## New lines and the polish pass (2026-12-10)

**New models**, in the game stance, each rigged with the full clip contract and checked from four sides:

| id | triangles | IoU front / back | joints |
| --- | --- | --- | --- |
| blotkit | 13,830 | 0.49 / 0.51 | - |
| sumistoat | 16,058 | 0.51 / 0.54 | - |
| calligrave | 18,540 | 0.65 / 0.63 | - |
| calligrave_majin | 22,422 | 0.64 / 0.62 | reuses `calligraveRig()` |
| dondon | 23,558 | 0.75 / 0.77 | 26 |
| thundrum | 17,370 | 0.74 / 0.69 | 25 |
| raikoni | 23,602 | 0.70 / 0.67 | 29 |
| raikoni_majin | 24,696 | 0.67 / 0.64 | 29, reuses `raikoniRig()` |

`raikoni.scad` is `module raikoni(majin = false)` and `raikoni_majin.scad` only calls it with `majin = true`: an
edit to `raikoni.scad` means rebuilding (with `--frames`) and re-rigging both ids.

**Tool fixes** (d7b03671, 38e55bb8): `compare.mjs` drops the image generator's pale watermark star in either bottom
corner (`dropCornerMark`), so IoU no longer counts it; `frames.mjs` and `index.mjs` write the shared JSONs under a
file lock and atomically, so parallel rigs no longer race; `views-steps.mjs` centres the crop on the real viewport;
`ppBack()` in `lib.scad` uses `180 + VIEW` to match the back camera. The watermark itself is still baked into 47
shipped sprite frames (a separate task).

**Polish pass**: every "still differs" note from the close tier and the stance rework was worked, 17 jobs, one commit
each (990121de to d57d1b2f, titled "creature-models: polish, ..."). Glacinid was skipped (retired). Rig bugs fixed on
the way: tidalfang's lilac sail went to the head, ironcarab's upper legs and dreadmaw's arms were mostly on the body,
glimfin was remodelled as a fish along Y with a new rig. Castlemaw Rage was re-rigged with Castlemaw (its rig imports
the base).

What still differs after the polish (open, small):
- veilpup, hollowolf (mane smaller than the wild fan), auroracle (plumes dark from behind in the preview),
  raikitsune (fur breaks geometric)
- dondon (sparks not modelled, ears cones), thundrum (stripes short dashes), raikoni (mane soft lobes, face small in
  the ruff), raikoni_majin (chest cracks faint from the front)
- blotkit (legs long, mask edge straight), sumistoat (torso a column, sash faint), calligrave (torso pillar, enso coil
  even), calligrave_majin (jaw hidden at 3/4, 4 blade strokes vs 6)
- moflame, moblaze (flames less ragged than the art), coalette (tongues faceted close up), caldermole (flames flat
  layered plates, 24.8k), embrock (crescent base reads like a torch)
- tuskling (hem fuller than the zigzag fringe), trenchtusk (head angular), kelvyre (hook trails behind), murkrat
  (smoke darker and smoother than the art)
- abysspark line, voltide (fins flat plates), tidalfang (sail shading flat, 24.9k), abyssrake (left loop edge-on at 3/4)
- budwing, bloomdrake (near wing a narrow blade), smellduck (tail dark at 3/4), bloomduck (wings flat slabs),
  bramblecub (tail hidden in the straight front view), briarvaunt (plume faceted)
- alloylark (back IoU 0.32), rivetalon (crouch hidden at 3/4), kykaiser (fan tips spiky), kykaiser_tenjin (tail a
  narrow plume, 24.7k)
- burrowyrm (smile a broken line), grubolt (roll straight, not curled), ironcarab (knees round balls), gnashfin,
  dreadmaw (tails longer than drawn)
- scalewisp (frond a spined stalk), pyrothal (limbs smoother than the angular art), starwhim (gap between mane and
  back), voidraxis (crossing behind the neck, 24.8k)
- tidespine, tsunamite (from the front the paired sails stand like two fins), umbrit (cloak billows back), wraithtide
  (strands flat ribbons), wickling (flame a symmetric crown, not one swept flame)
- nerohat (fingers thin), slushpup (cloud lumpy, below the face from the front), prismolith (plate edges proud),
  mudbub (far arm long), castlemaw (cloak shows flat cut faces from the side and top), craterhulk (darker and bluer
  than the art, 24.6k)
- zaptus (tuft symmetric), mufflo (wool cap lobes), wooltug (outline less shaggy), brookrawl (round at 3/4, thin
  legs), coldplate (spine reads as knobs)
- cryptorb (vortex concentric bands), cindercap (spots round and even), infernomorel (blaze shorter and spikier),
  glimfin (dorsal spikes thin), scorpit (abdomen swings to one side: a stance fix still due)
- dreambud, twinklit (face 2 units off the drawn spot at 3/4, the cost of a centred face), gravelwisp (hood smooth), tombdune (arms less bulky), devourest (gradient
  concentric, not diagonal stripes)
- puffinch (tail sweeps to +X), hoarfrowl (ears flat cards, breath pale), darkone (mist grey), dunevenom (two legs a
  side, the art suggests three), pyremoth (lobes tidy), elemutt (bun snail-like)

## 2026-12-19 Ewa Utopia landmarks (NPC set, `--npc`)

Fifteen static set pieces, one root joint each: `ulm_synthezoid`, `ulm_drone_throne`, `ulm_gravity_pod`,
`ulm_sunlion_figurehead`, `ulm_nine_tail_seal`, `ulm_cleaver_hill`, `ulm_ice_lotus`, `ulm_five_leaf_grimoire`,
`ulm_split_lab`, `ulm_blindfold_watcher`, `ulm_skull_bunker`, `ulm_outlaw_camp`, `ulm_three_pillars`,
`ulm_kapsalon_scooter` (the team logo from `_ewa_screens.scad`) and `ulm_star_stone`. Original designs that nod to the
homage Ewamon; each header says which. Built with `OPENSCAD=.cache/openscad/openscad.exe node src/build.mjs --npc <id>`.

## 2026-12-22 Zenryu, sculpted

Zenryu is the first creature built from `sculpt/<id>.mjs` (README "Sculpted creatures") instead of a scad: blended muscle
and cloth, about 170 clumps of swept fur, painted and occlusion-shaded vertices, 39k triangles, 412 KiB rigged (was 229).
New skeleton (41 joints: knees, feet, jaw, chest, eyes, eight tail links, mane, sash) and 13 clips on planted feet, with
a kata, a breathing form, a stepping punch and a roar. `scad/zenryu.scad` is no longer built (the sculpt wins).

Zenryu Majin followed the same day as a form of that sculpt (`make(opts)`): gold mane and plume, a flickering flame crown, teal
eyes, the forehead mark, low fists, six jumping sparks. 35k triangles, 320 KiB. Differs from the art: the horns are thinner, the
cyan cracks on the skin are sparks around it. The 412 KiB above became 340 when rig.mjs learned the sculpts' position grid.

The other 43 legendaries, mythicals and forms were sculpted the same day by five parallel sessions, by SCULPTING.md. The forms of
non-legendary bases (18) are sculpts of their own; those bases are still scads. The old scads stay in place, no longer built.

| id | triangles | KiB | still differs from the art |
| --- | --- | --- | --- |
| `titanox` | 29,868 | 221 | pauldrons rounder, wrist chains shorter, cheek guards boxier |
| `vespera` | 23,868 | 199 | no pink glow line under the breastplate, halos thicker, feet together |
| `necrion` | 29,968 | 269 | flames are smooth tongues, wisp trails shorter |
| `voidraxis` | 29,350 | 227 | the mane catches a paler rim light than the near-black art when it bows |
| `abysspark_tenjin` | 28,741 | 212 | fewer lightning marks, fins read as feathers, tail straight |
| `acier_majin` | 25,995 | 192 | lower left sword shorter and raised, helm plainer |
| `badlander_majin` | 29,954 | 242 | faces forward, fur partly covers the lower bandoliers, hat further back |
| `hyoryu` | 26,462 | 257 | mane thicker, frost wisps are small splinters; keeps `fly` |
| `hyoryu_majin` | 29,289 | 290 | belly bands more regular, blade edge less shredded, no red spatter |
| `kelvyre` | 19,314 | 245 | ice cut in triangles instead of diamonds, no white outline glints |
| `kelvyre_majin` | 21,997 | 273 | a fixed grin (no jaw joint), collar closed |
| `kelvyre_tenjin` | 22,672 | 268 | small rays instead of sparkles on the halo |
| `calligrave_majin` | 28,767 | 273 | brushes keep their cream bristles, as on the back sprite |
| `castlemaw_rage` | 29,896 | 272 | fur in larger locks, chest skull glows less, no gun smoke |
| `clementar_majin` | 29,345 | 252 | fewer vines and robe cracks, blunter tail tip |
| `lumyth` | 29,019 | 248 | cape points curl less, hair rope has fewer strands, no loose specks |
| `lumyth_tenjin` | 29,179 | 249 | pinks cooler, small white sparkles on the wings |
| `noxmyth` | 28,805 | 235 | silver edges quieter, red pleats plainer |
| `noxmyth_majin` | 29,233 | 247 | belly crack is one line, more red lining in the hood |
| `astaroth` | 29,721 | 238 | wings half open, no crown over the back view |
| `bankaiser` | 32,844 | 339 | the 2027 redesign (beast-swordsman, `getsuga`): scarf narrower and less hooked, stripes on the mask broader, robe without sleeves; no loose sparks |
| `gemknight_tenjin` | 24,576 | 195 | cape flies out less, plates rounder |
| `glimmereen_tenjin` | 15,694 | 154 | wings opaque, colour bands softer |
| `hollowmane_rage` | 29,787 | 261 | mane straighter and spikier, a longer skull |
| `ravatar` | 29,480 | 251 | chest swirls half under the ruff, topknot spikier |
| `ravatar_air` | 29,913 | 258 | silver and cloud bluer, scrolls smaller |
| `ravatar_earth` | 28,297 | 265 | tail twigs thin, ground energy a cleaner arc |
| `ravatar_fire` | 29,905 | 289 | less loose smoke and sparks, flame tips pinkish |
| `ravatar_water` | 27,766 | 252 | back plate rounder, fins broader |
| `ravatar_avatar` | 29,953 | 293 | no aura, fist fire hides most claws, wave smaller |
| `katamute` | 27,742 | 242 | plume a fuller billow, fewer loose curls |
| `infernomorel_majin` | 25,675 | 216 | cap tipped back so the face shows, gills show when it rears |
| `kykaiser_tenjin` | 25,568 | 210 | swords plainer, breastplate scrolls simplified |
| `lawlander_tenjin` | 28,822 | 229 | faces forward, cape flap shorter, revolvers small |
| `sunjaw` | 29,947 | 272 | mane more upright, chest scars mostly under the beard, tail swings left |
| `raikitsune` | 27,384 | 233 | tail fan more regular, leg guards barely show at game size |
| `elemutt` | 23,375 | 178 | coat a shade paler, knee stones blockier |
| `necrogeist_majin` | 20,285 | 159 | slimmer, fewer holes in the wings |
| `raidori_tenjin` | 26,318 | 223 | porcelain slightly blue, longer legs |
| `raikoni_majin` | 29,297 | 243 | both fists hang low |
| `solpyre_tenjin` | 29,488 | 234 | no burning rock (scenery), chest feathers more regular; gained `fly` |
| `thornback_tenjin` | 29,860 | 241 | stands instead of sitting, blossoms cool white |
| `toxshade_majin` | 28,485 | 245 | no ground smoke (scenery), back cracks mostly under fur |

### Wave 1 of the other 171 (2026-12-22): 38 sculpted

| id | triangles | KiB | still differs from the art |
| --- | --- | --- | --- |
| `bramblecub` | 20,713 | 165 | stands upright on two legs like both sprites |
| `briarbear` | 26,457 | 198 | the tail ends in the berry bud, the cream head shows as a patch on the skull |
| `thornback` | 25,268 | 198 | head faces ahead, leaf thatch tidier |
| `cindercap` | 19,041 | 158 | gills hardly show at rest, the cap tips back for the face |
| `pyrecap` | 25,371 | 206 | smoke is solid billows, blue-grey in the game |
| `infernomorel` | 24,965 | 204 | flame bed fuller, long claws where the art has thick fingers |
| `flampling` | 15,763 | 130 | hovers, the fire under it is scenery; the pale mask turns a little tan |
| `solpyre` | 29,072 | 224 | burning rock is scenery, the medallion is smooth rings; keeps fly |
| `glimfin` | 20,082 | 167 | soft toes instead of flippers, the pale heart on the back sits lower |
| `voltide` | 19,580 | 162 | shorter body, the sail is thin seen head-on |
| `abysspark` | 26,710 | 205 | hovers like its Tenjin, no cyan flame on the tail or halo round the lamp |
| `fennorange` | 22,938 | 181 | the right paw lies beside the orange |
| `berkest` | 28,096 | 238 | the light arcs are smooth instead of broken into flecks |
| `clementar` | 29,937 | 257 | the hood closes the neck, the tartan on the sleeves is softer |
| `glimp` | 12,863 | 110 | the bubbles are opaque, the face paler in the game |
| `glimmereen` | 16,862 | 132 | wings bluer than the near-white art, the bead only reaches the bow |
| `shardling` | 15,602 | 149 | the rainbow aura is ten floating slivers instead of a flame outline |
| `gemknight` | 24,409 | 209 | the burst behind the helm is a fan of slivers, no rays off the sword, one cape sweep |
| `murkrat` | 22,312 | 186 | a pup with a bigger head and eyes, the smoke is rolled tongues, the tail curls up |
| `toxshade` | 28,826 | 251 | no ground smoke, the Majin's body |
| `malice` | 12,860 | 119 | very close, pink under the fingers as on the back sprite |
| `devourest` | 17,378 | 144 | the scrollwork on the back is simpler |
| `necrogeist` | 24,068 | 185 | the light burst behind it is not modelled |
| `raidori` | 25,286 | 266 | white patches on all four legs, both front wrists lilac |
| `acier` | 28,720 | 202 | the longsword is shorter than drawn so it clears the ground, two white sparks in the hollow face |
| `kygra` | 18,608 | 149 | upright instead of the hunched twist, eyes bigger with gold irises |
| `kykaiser` | 28,556 | 224 | breastplate scrolls simplified, the mane is separate ribbons from behind |
| `dondon` | 17,893 | 166 | the bolts flicker, the drum's commas are longer and thinner |
| `thundrum` | 22,775 | 182 | square on both fists, chest slabs fainter |
| `raikoni` | 29,968 | 256 | the beard is fuller and hides the chest, the right fist rises in the idles |
| `hollowmane` | 28,832 | 247 | the mane is spikier and more even, the chin partly covers the heart |
| `dustcub` | 23,637 | 182 | bigger head and eyes, left fist by the hip |
| `badlander` | 29,053 | 232 | faces forward, duster flares less, pelt in larger locks |
| `lawlander` | 29,232 | 227 | faces forward, cape corner shorter, embroidery simplified, revolvers small |
| `castlemaw` | 26,696 | 230 | coat edges smooth cloth, steel leans blue, cloak in larger locks |
| `blotkit` | 16,729 | 142 | taller on its legs, shorter in the body |
| `sumistoat` | 18,760 | 160 | eyes a little sterner, sash broad on the front |
| `calligrave` | 23,503 | 190 | the coil ends in a point, hands larger, the seal is a spiral |

### Wave 2 of the other 171 (2026-12-22): 45 sculpted

| id | triangles | KiB | still differs from the art |
| --- | --- | --- | --- |
| `budwing` | 21,151 | 205 | three pairs of legs (the old model had four), eyes larger, body straight back with the tail swung to its left |
| `bloomdrake` | 25,694 | 237 | three pairs of legs, bigger head, longer wing leaves, flower on a green stem |
| `florasage` | 29,309 | 253 | four legs under an upright chest, bigger head and eyes, fewer and chunkier green signs |
| `scalewisp` | 21,590 | 178 | both wings raised (the art has one down), bigger head and eyes, belly hardly visible from the game camera |
| `rexaloft` | 26,188 | 205 | faces ahead, eyes larger than the yellow sparks of the art, green a little brighter, keeps `fly` |
| `tidalfang` | 25,250 | 211 | clawed hands with a small fin instead of the webbed mitt with one long claw, veins in the sail simpler |
| `abyssrake` | 20,974 | 170 | jaw ajar at rest (it roars in its clips), fin leans to its left so it shows from the front, no rock chips |
| `glacifang` | 24,633 | 229 | mouth shut at rest, frost bubbles come and go, tail up behind it as on the back sprite |
| `blizzraak` | 26,179 | 243 | faces ahead, the frost swirl is a few slivers off the wings, the tail blade is smoother, keeps `fly` |
| `stormchick` | 19,458 | 168 | stands on its feet where the art tumbles in the air, the back tufts take a slight green tint |
| `thundrix` | 29,192 | 235 | hovers, no glow or cloud behind it, tail feathers plain gold without the jagged bolts, keeps `fly` |
| `puffinch` | 13,435 | 124 | faint feather relief on the back where the art is flat tan |
| `gustling` | 25,271 | 192 | the open wing is a second pair that grows out once a wing lifts, seen exactly from the side the open fan is thin |
| `galeforth` | 29,565 | 253 | the crest lies along the crown and sweeps to its left, keeps `fly` |
| `corvlet` | 21,038 | 160 | looks ahead with both eyes (near profile in the art) |
| `ravenmourne` | 28,558 | 211 | looks ahead, cape wings narrower than drawn, back crystal mostly hidden by feathers, keeps `fly` |
| `augurvane` | 26,078 | 178 | looks ahead with all three eyes, the rim light pulls the navy towards plum, keeps `fly` |
| `smellduck` | 16,758 | 132 | the bud stands up, tipped back 12 degrees (the back sprite lays it sideways) |
| `bloomduck` | 22,559 | 183 | the flower sits further back so the scowl shows from the game camera, wings half open |
| `shiveruff` | 20,377 | 179 | the ruff is finer than the drawn broad feathers, the snowball sits on a short visible stalk |
| `blizzhowl` | 28,183 | 248 | the tails are white from about halfway where the art keeps more blue, the wheel is symmetric, no sparkles |
| `auroracle` | 29,239 | 261 | a little more saturated, the plumes form a symmetric upright wheel instead of a sideways sheet |
| `veilpup` | 29,165 | 255 | the mane is spikier and leans less to one side than drawn |
| `hollowolf` | 29,920 | 255 | the fur under the scarf reads bluer in the game, the three orbs hang round the open hand |
| `mufflo` | 17,518 | 150 | a touch whiter in the game than the sprite's cream, ears pink inside as on the back sprite |
| `wooltug` | 23,005 | 178 | the look a shade sterner, the lowered head hides the bell in `lunge` |
| `rambull` | 28,535 | 214 | a centaur with four hooved legs as both sprites show (the old model had two), the wool on the rump more swirled |
| `pebblit` | 21,214 | 163 | whites and quartz look cooler (lavender) in the game than the pink of the art, eyes bigger |
| `lithokrysm` | 22,318 | 165 | shields mirrored and held half open, crystal tips cooler, extra small crystals behind the crown |
| `prismolith` | 23,143 | 191 | stands square instead of leaning on one arm, shoulder bosses stand proud from the side |
| `embrock` | 20,430 | 182 | the nostril flames are short and lean outwards so they clear the bigger eyes, less maroon on throat and belly |
| `magmolith` | 22,958 | 196 | fewer lava lines than the drawn net |
| `coldplate` | 29,606 | 221 | two eye lights instead of one pale bar, no dust |
| `glaciarm` | 24,327 | 254 | helm and greaves smoother, the frost swirl is a few short wisps per fist, no dust |
| `pebfist` | 20,165 | 146 | eyes larger with whites, sculpted brow ridge so it still scowls when happy, no dust |
| `geoboxer` | 29,217 | 195 | fists mirrored but for a small height difference, stone and clay slightly warmer, no dust |
| `zaptus` | 13,718 | 105 | smooth skin instead of the fuzzy outline, a small glint added to each eye |
| `nebucloak` | 26,913 | 191 | the cape flares evenly where the art blows it to one side, legs nearly mirrored |
| `archonosis` | 28,693 | 213 | orb arms neater than the drawn swirl, crystals only on the left shoulder |
| `nettlewisp` | 29,631 | 242 | the cloak reads as leaves more than moss strands, both arms hang free |
| `briarvaunt` | 29,912 | 272 | coat in clean colour areas instead of speckle, sharper blaze, the small spirit figures became plain lights |
| `wickling` | 15,271 | 132 | the flame has fewer, fatter tongues |
| `ignispectre` | 29,848 | 235 | no smoke puffs at the base (scenery), robe folds more regular |
| `dreambud` | 16,582 | 136 | rounder puffs, no ground clouds or shadow (scenery) |
| `starwhim` | 23,411 | 200 | stands instead of striding, mane streams back, star trail shorter |

### Wave 3 of the other 171 (2026-12-23): 44 sculpted

| id | triangles | KiB | still differs from the art |
| --- | --- | --- | --- |
| `brookrawl` | 27,646 | 188 | Gloves a little smaller than drawn. The sandy dapples are whole slabs on breast and belly. The falling embers are left out. A small mouth opens in the clips. |
| `tidespine` | 23,365 | 196 | Faces ahead, the crystal fan has fewer and longer crystals. The glowing stone sits on both sides of the back. |
| `tsunamite` | 29,542 | 221 | Horns a bit longer and ringed. The sail pattern is softer than the drawn net. No puddle or drops (scenery). |
| `gnashfin` | 16,226 | 146 | The navy reads bluer in the game. The far eye is partly hidden by the snout from the side. |
| `dreadmaw` | 25,271 | 200 | The bandana reads more violet and the blue more saturated than drawn. The chain has fewer turns. |
| `wraithtide` | 19,654 | 182 | The smoke reads bluer than the slate of the art. The fins are less ragged and have no loose scraps. The eye wisps are symmetric. |
| `ripshell` | 29,951 | 210 | The shell is a symmetric egg instead of flaring to one side. Softer outlines between the armour plates. The flask is a small bottle, because the round glass one read as an eyeball. |
| `mudbub` | 18,834 | 162 | The mud is one sheet plus spots, less speckled. The navel is a dot. |
| `bogmaw` | 21,802 | 185 | Smoother hide, teeth cleaner and more even. |
| `grubolt` | 14,653 | 133 | Eyes much larger than drawn (first stage). The game light makes the greys bluish. |
| `ironcarab` | 24,968 | 186 | One eye shows from the side, both nearly head-on. Dark parts get a gold rim from the game light. |
| `hexroach` | 18,751 | 168 | Smoother and rounder than the drawing. The sacs sit the same on both sides. |
| `blighthex` | 29,672 | 245 | Limb plates smoother than the drawn rock. The front talons rest on the ground, not in the air. |
| `ampmite` | 22,081 | 210 | The gold eyes have a brown pupil and glints (the art has none). The globes sit side by side. |
| `luxtrik` | 21,982 | 190 | Smoother than the art, with less dark bark showing and fewer leaves. |
| `alloylark` | 15,261 | 140 | Faces forward. The middle crest blade shows upright from the front, because the camera looks down on it. Eyes larger than drawn. |
| `rivetalon` | 19,586 | 190 | Gold beak as in the back sprite (steel in the front one). Stands more upright than drawn. The far eye is a sliver from the side. |
| `flowbot` | 17,534 | 203 | The pedestal is left out, as before. From behind, the fan of bolts lies over the upper back, because it starts there. |
| `glowtent` | 12,693 | 155 | A second light spot on the back, as in the back sprite. A small mouth, not in the art, shows only when it cheers or yelps. |
| `toxiveil` | 18,160 | 189 | The bell is a little lighter and bluer. The skull's teeth look slightly drippy. |
| `snapling` | 18,932 | 183 | Teeth whiter than the art's tan. The loose green flecks are left out. The tail is smooth, without scales. |
| `venobulb` | 28,098 | 232 | All four limbs planted (the art raises one fist). Two flytraps per shoulder. The drifting flecks are left out. |
| `seedrift` | 16,864 | 153 | The green pollen cloud shows only when it blows. The down is slightly cooler than the cream in the art. |
| `blossomsail` | 27,233 | 217 | The head looks ahead. The tail fans to both sides instead of sweeping to its left. |
| `mossling` | 27,300 | 202 | The pebbles and clods are left out as scenery. The front feet have claws too. |
| `verdatide` | 29,258 | 231 | The head looks ahead. The flippers are smoother than the dappled art, and there is less grass on the outline. |
| `bloomsprite` | 29,655 | 268 | The golden halo is a few golden motes. The head and eyes are larger than drawn. |
| `resilian` | 15,383 | 145 | Amber eyes have a soft dark pupil spot so it looks at you. Red squares are also on the underside of the abdomen, for the back view. |
| `resilith` | 18,901 | 169 | Three planted leg pairs plus one raised hook pair. Crystals are faceted instead of round drops. The green is a touch brighter. |
| `resilithorn` | 26,372 | 211 | The back plates look more like shingled bark than the large smooth plates of the back sprite. Ferns stand in two rows along the ridge. |
| `darkone` | 21,549 | 195 | Eye larger than drawn. The fire is solid, not see-through. |
| `darkyon` | 27,633 | 219 | Hood tipped back so the eye shows from the game camera. Eye larger. |
| `aonred` | 29,978 | 240 | Only a crescent as emblem on the plates. Wing flames broader than drawn. Phoenix beak paler. |
| `nerohat` | 11,917 | 93 | Arms nearer the body. Face and zigzag sit higher, for the camera. The zigzag is a mouth that opens. |
| `fedoraith` | 22,369 | 174 | Wingspan narrower. The shroud is a little more violet. |
| `miscarmen` | 18,093 | 141 | Upright instead of pitched forward. Tufts chunkier. |
| `mismagmen` | 23,417 | 198 | Brim tipped up in front. 12 ribbons plus one lifted, not 15. No white band behind the smirk. |
| `slushpup` | 24,145 | 186 | Sits square like a cub, soles forward, instead of lying turned. The breath cloud is smaller than drawn and comes and goes. |
| `frofloe` | 23,467 | 220 | Stands higher than the crouched sprite and is a little paler. Each shoulder has its cluster of shards, where the front sprite shows one. |
| `snowlet` | 17,067 | 123 | No feet, as drawn, so it hops and rolls. The blue dip is paler in the game light. |
| `hoarfrowl` | 26,315 | 196 | Looks ahead. Ice rings round both eyes, where the art shows one. Wings slightly shorter than drawn. |
| `rimeidol` | 23,873 | 202 | The mask has no jaw, so there is no open mouth. The wound bands of the back sprite are left out. |
| `murmink` | 26,310 | 250 | Has both the ringed tail (front sprite) and the rump fire (back sprite). Threads hang closer together than drawn. No opening mouth. |
| `velvetomb` | 28,663 | 225 | Hovers. The smoke is cleaner and less dense than the art. No opening mouth. The dim violet spot on the back sprite is left out. |

### Wave 4 of the other 171 (2026-12-23): 44 sculpted

| id | triangles | KiB | still differs from the art |
| --- | --- | --- | --- |
| `moflame` | 24,528 | 211 | The mouth is a fox's muzzle with a small dark nose, which the sprite does not clearly draw. The bib goes a little grey in shadow. |
| `moblaze` | 27,595 | 259 | The fan stands turned to its left, so it is narrow head-on. Three fireballs instead of the sprite's larger scatter. The chequered marks on the coat are left out. |
| `coalette` | 25,634 | 212 | No loose sparks. The dark red under-edge of the tail is narrower. |
| `caldermole` | 29,690 | 234 | No smoke or molten floor (scenery). The lava lines are strips over painted plates and do not follow every plate edge. |
| `kindlegrub` | 23,306 | 216 | Three planted leg pairs plus a fixed fourth pair at the rear. The load sits centred on the back. |
| `pyremoth` | 24,453 | 201 | Four falling scales instead of six. The fur is more clearly locked than the sprite's smooth plush. |
| `serpyre` | 24,399 | 179 | The coil is an open C with the tail rising behind, not a closed loop. |
| `pyrothal` | 23,096 | 191 | The raised right hand is open rather than a fist. The yellow under the tail is narrower. |
| `burrowyrm` | 21,054 | 159 | Departs from the smooth back sprite on purpose: overlapping plates down an S-curved neck and a head with brow and jaw, or it reads as a column from behind. The sand is flat-sided slabs, each on its own joint. |
| `dunescale` | 29,352 | 215 | The crown is a smooth dome where the art has a ridge. The neck slab is shorter. |
| `mesadrake` | 29,963 | 235 | More cracks in the mesas. The blown sand is thin streaks. |
| `shalewing` | 18,497 | 136 | The wings show slightly less tan skin. The slate looks a touch blue in shade. |
| `petraptor` | 25,605 | 181 | The crest leans further back than drawn and is a fifth shorter, or it is a pointed hat from the front. The far eye is mostly behind the beak from the side, as in the sprite. |
| `scorpit` | 16,427 | 171 | The lime licks are simpler. The crystals are less white. |
| `dunevenom` | 23,843 | 184 | The knees are smoother and rounder. A thin dark gap shows between hood and glass. |
| `gravelwisp` | 16,481 | 141 | Less of the sand twist shows under the hem. The cloth is clearly sand brown on purpose: nearly white, a pointed hood can be misread. |
| `tombdune` | 24,750 | 181 | Its signs are a diamond in a diamond with two strokes instead of the drawn bent spiral, on purpose. The wet light is pale lavender. `faint` ends with the lid shut. |
| `tuskling` | 20,692 | 169 | The trunk curls up lower and further to its right than drawn, so both eyes stay free. Snow a little whiter than the sprite. |
| `shagtusk` | 29,475 | 215 | The snow bands on the flanks are smaller than drawn. A bare patch in the back snow on both sides (drawn on one). |
| `rimetusk` | 29,822 | 230 | The snow on the brow is a V-shaped patch; the drawn V runs further out to the ears. |
| `scraphog` | 24,243 | 182 | Crystals on both sides of the ridge. Lower legs greyer than drawn. A stub of a curly tail. |
| `trenchtusk` | 14,047 | 202 | Two tusks on each side; the art shows two on one side and one on the other. The exhaust sits high on the rump and bends to its left. |
| `joeyjab` | 21,313 | 171 | Eyes slightly bigger and fiercer than drawn. |
| `roobrawler` | 29,287 | 205 | More relief in the belly and back than drawn. More of the toes is cream than just the claws. |
| `gustuff` | 29,734 | 227 | Two pairs of wings, a reading of the two drawings. Eyes bigger than drawn. The ball of a tail is smaller than drawn. |
| `cirrileap` | 29,645 | 220 | Both wings half raised (the drawings have one up, one down). The tail is one cloud with licks at the top. The mane is whiter against the body than drawn. |
| `sproutgrub` | 17,936 | 132 | Greens and face a little greener than drawn. It sleeps in everything it does itself; open eyes only in battle clips and `idle_wake`. |
| `leafcoon` | 16,168 | 129 | Slit and eyes turned to the front. The twig floats above it and the cocoon swings from it; in `faint` it sits down on the ground. |
| `mantleaf` | 29,921 | 235 | Three leaf wings a side lie over the abdomen as on the back sprite, so less of them shows from the front than drawn. |
| `yahit` | 16,704 | 119 | Hat and tail a bit warmer than drawn (the game's rim light). The monocle has no lens. |
| `yaschamp` | 24,960 | 174 | Snout straight ahead, so both eyes show. The black trunks catch a red rim, and the grey-blue sheen is weaker than drawn. |
| `yasprime` | 29,952 | 231 | The cape is two halves: the back stays largely bare as on the back sprite, and little of it shows between the legs from the front. |
| `fibrostis` | 28,586 | 244 | No standing curls of dust, for the same reason; puffs in four clips. The front goes slightly cool in the game light. |
| `chrysotox` | 29,988 | 221 | No standing haze: as a solid shape it reads as slugs; puffs in five clips. The ankles are rounder than drawn. |
| `umbrit` | 13,215 | 111 | The smoke is thin curled shreds, not a ragged cloud. Arms slightly thicker than drawn. |
| `voidraith` | 27,576 | 207 | Small violet glints in the sockets (drawn empty). Bone shows only through the two thigh tears. The right hand is low instead of raised. |
| `cryptorb` | 19,558 | 178 | A ball, not a disc: three extra small plates behind, more code rows round the sides and back. Steel lids so it can blink. |
| `ultraze` | 28,954 | 200 | Symmetrical stance, both arms low. No rust. The nose hole is a small notch. |
| `vysion` | 25,126 | 186 | The knees are flat red shields let into the legs. Fewer plate seams. |
| `twinklit` | 8,329 | 79 | Sleeps as drawn, but opens its eyes in `windup`, `lunge` and `hurt`. No cream splash on the back, a few more sparkles instead. |
| `lumistar` | 17,502 | 167 | The ring passes through the hollows beside the top point. The tunic zigzag is mostly hidden. |
| `stellaria` | 25,417 | 194 | The gown is closed all round: a plain long dress under the overskirt. Faint lilac pupils. No separate long scarf end on her left. |
| `meteorb` | 17,710 | 137 | Both eyes sit on one plate, so the seam between them is gone. Eight pebbles instead of six. |
| `craterhulk` | 26,524 | 182 | Eyes longer and narrower. More cracks in the stone. Same lava bands on both fists. |

## New since the last wave (2026-12-25)

| creature | triangles | KB | what differs from the art |
| --- | --- | --- | --- |
| `periwick` | 15,264 | 132 | Skin on the back of the eyes, so it can shut them. The shell opens on the side away from the camera. |
| `glowhelk` | 19,225 | 159 | The lantern hangs beside the face, not before it: the game looks down from 30 degrees. Two short feelers under the chin, a moustache one day. |
| `beaconch` | 27,765 | 205 | One shell from the surf to the lamp instead of a tower on a rock. New: three lit windows, a brass rail, barnacles along the tide mark. |
| `gampire` | 25,000 | 181 | Two buttons on the shirt and drops of rain on the canopy, neither drawn. Eight fingers of two joints: the canopy folds, breathes and turns inside out. |
| `marmug` | 25,400 | 162 | The enamel mug is the body: it rocks, hops and falls over, and the pup goes up and down in it. |
| `marmettle` | 33,500 | 231 | One arm is the handle, the other the spout. Water and steam are on joints of their own that stay shut until a clip wants them; in cover the mug on its head becomes the lid. |
| `voltaura` | 30,700 | 244 | Back on 2026-12-27. The wings, sparks, crystal and orb glow (about 12 % of the surface). `idle_orb` lifts the orb and spins its rings, `idle_crackle` snaps the wings open. The wings are flat: edge-on they nearly vanish. |
| `voidraxis_tenjin` | 39,979 | 327 | 2027-01-01, a form of `sculpt/voidraxis.mjs` (`make(opts)`, `makeRig(opts)`). The night skin is one coat of plates with a gold hem over a body of light; ten shards float in two wings, each shard on its own joint, and the ring's ticks turn under a lens that stays on top. 46 joints. The battle looks at him from the side, where flat wings square to him were gold sticks: they are swept back 38 degrees (`SWEEP`), each shard fanned a little more, and the ring stands turned 30 degrees and sways. In `faint` the wings and the ring fall in the world, not with the neck (`fall`, `LIES`), and lie on the ground round him. `spark` is a bare joint between both claws, for the film of Big Bang. `motion.mjs` names the ticks of the ring (30 degrees a loop, twelve alike) and the wings thrown open at 1.60 s: both meant. Differs from the art: mouth and neck face forward, all the tail's end is light, short locks between the horns. |
