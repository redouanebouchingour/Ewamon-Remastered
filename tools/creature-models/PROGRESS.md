# Sprite-accuracy pass over the 3D models (started 2026-10-28)

Goal (the user): every model an almost exact copy of its sprite. Method: `MODELLING.md` (the brief every modelling
agent follows), `src/measure.mjs` (gridded sheet + palette + traced outlines), `src/compare.mjs` (silhouette IoU),
lib.scad's new helpers (`plate`, `slab`, `pp`, `ppBack`, `prism`, `lathe`, `fromSheet`, `eye(lid_dir)`). OpenSCAD
2026.10.27 snapshot lives in `.cache/openscad/openscad.com` (set `OPENSCAD` to it; the installed 2021.01 cannot build).

Retired (2026-12-10): galaxion, glacinid and voltaura left the game for the new legendary trio (titanox, vespera,
necrion). Their scads, rigs, GLBs and `frames.json` / `rig-parts.json` / `index.json` rows are gone; the lists below
are the record of their time. The new trio was modelled and rigged the same day (below, "The legendary trio").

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
