# @ewa/creature-models

Hand-written models of every creature, one `scad/<id>.scad` (OpenSCAD) or `sculpt/<id>.mjs` (below) per sprite id in
`packages/client/public/creatures/creatures.manifest.json` (species plus their `_majin`, `_tenjin`, `_rage` and relic
forms), built into GLBs the client can load:

- `packages/client/public/creature-models/<id>.glb`: one mesh, vertex colours (`COLOR_0`), 1 m tall, feet on y = 0,
  centred in x / z, facing +Z, `KHR_mesh_quantization` + `EXT_meshopt_compression` (the loader's `MeshoptDecoder`
  reads it, like the character GLBs); the colour alpha is the glow mask (below). The game scales it to `heightM`.
- `packages/client/public/creature-models/<id>.rig.glb` for a rigged creature (below) instead: its static GLB is then
  only the rig's input and lives in `glb/<id>.glb` here, out of the client's public folder (its byte ceiling).
- `packages/client/public/creature-models/index.json`: every built model with its byte size.
- `previews/<id>.png` (repo root, not tracked): sprite | model from the front | model from the back.

The game draws these bodies in place of the sprite cards per the "Ewamons overworld" and "Ewamons in battle" graphics settings (render
IMPLEMENTATION-NOTES "3D creatures").

## Glow

The vertex colour's alpha is the glow mask (emissive in game). The build applies the sprite pipeline's rule per
colour: bright (HSV value >= 0.92) and vivid (chroma >= 0.4), the most vivid first, until 8 % of the surface glows.
Override a colour in its scad with an alpha marker from `lib.scad`: `[r, g, b, GLOW]` always glows, `[r, g, b,
NOGLOW]` never does. `node src/build.mjs --glow-preview <id>` writes `.cache/glow/<id>.png` (the sprite's glow mask |
the model with only its glowing colours lit), and `COLORS=1` prints each colour's share and whether it glows.

## Commands (from this directory)

```bash
node src/ref.mjs <id …>      # cut the front + back art out of the atlases into .cache/ref/<id>.png (+ _front, _back)
node src/build.mjs <id …>    # scad -> 3mf -> glb + previews/<id>.png
node src/build.mjs --all     # every scad/*.scad
node src/build.mjs --index   # rewrite index.json only
node src/build.mjs --no-preview <id …>   # skip the OpenSCAD preview renders
```

## Modelling a creature

1. `node src/ref.mjs <id>` and look at `.cache/ref/<id>.png` (front on the left, back on the right). The front sprite
   is a three-quarter view facing the viewer's left; the back sprite shows the back facing right.
2. Write `scad/<id>.scad`. Start with `include <lib.scad>` and use its helpers (`ell`, `blob`, `limb`, `chain`,
   `spike`, `petal`, `eye`, `mirror_x`); `scad/cindercap.scad` is the worked example. Conventions:
   - Z up, feet on z = 0, the creature faces -Y, +X is the viewer's right. About 40 units tall (only proportions count).
   - Every part inside a `color()` (RGB vectors 0..1 picked from the sprite). Uncoloured geometry is a warning.
   - Readable at game size: a clear silhouette, the sprite's main colours in the right places, a face with eyes,
     and the signature features (horns, flames, cap, wings, tail, markings). Stylised and chunky beats fiddly.
   - Match the sprite's expression: `eye()` alone is wide open and cute. For glaring or menacing eyes give it `lid`
     (0.4-0.5), `lid_tilt` (25-32, slants down towards the nose) and `lid_c` (the socket or skin): a lidded eye also
     loses its highlight, gets a slit pupil and a lower-lid squint. Make it big enough to read at game size, sink it
     into the head with a brow ridge in the skin colour overhanging it (`scad/gnashfin.scad`), and remember a positive
     `yaw` turns a +X eye outward; a negative one buries it and bulges its white rim out of the side of the head.
   - Big creatures need real anatomy, not a ball head: a snout and separate lower jaw, wings as finger bones with
     membrane between them (`scad/rexaloft.scad`), serpents on a smooth spline (`scad/voidraxis.scad`).
   - Floating parts are fine (flames, orbs, halos) but keep them close to the body.
   - No platforms, pedestals, puddles or ground pools under the creature: it stands on the game's ground. A creature
     that hovers keeps its gap with a `// ground: <z>` line (the scad z of the ground; `scad/flampling.scad`).
   - Budget: aim for under 25k triangles (the build refuses over 40k). No `minkowski()`; keep `$fn` modest.
3. `node src/build.mjs <id>` and look at `previews/<id>.png`. Fix what does not read like the sprite (proportions,
   colours, a hidden face, missing features, the back) and rebuild. Two or three passes is normal.
4. Forms (`<id>_majin`, `_tenjin`, `_rage`, ravatar's relics) start as a copy of the base model and change what the
   form's art changes.

## Sculpted creatures (`sculpt/<id>.mjs`)

A creature can be a sculpt instead of a scad (first one: Zenryu, 2026-12-22). `src/sculpt.mjs` is the kernel: signed
distance shapes blended into one smooth skin (`field().add(prim, k)`, `S.surface`), fur locks, horns, cloth, wraps and
ribbons swept along splines (`S.sweep`), and a colour per vertex from a dark-to-light ramp that baked occlusion and the
surface's own creases shade. No OpenSCAD: a build takes seconds. Same frame and units as the scads. `build.mjs <id>`
picks the sculpt over a scad of the same name, `--all` includes them, and the outputs (GLB, `frames.json`, preview, rig)
are the same.

- `node src/look.mjs <id> [--views 30:10,0:5,210:10] [--span 15 --centre 0,-5,32]` draws it in software in a few
  seconds: use it for every pass, then check in the sandbox. The game's light is flatter than the preview's, so paint
  the contrast stronger than looks right in `look`.
- `node src/pose.mjs <id> [--clip walk:8] [--view 40:18]` poses the sculpt with its rig in the same software renderer: every clip on one sheet
  without a build, a browser or the GPU.
- Every part gives its skin weights itself (`skin(p, info) => [[joint, weight], …]`), so limbs and tails bend smoothly.
  They travel in the static GLB (`_SKINJ` / `_SKINW`) and the rig file has no `assign`. Pivots are exported from the
  sculpt and imported by the rig, so the two cannot drift apart.
- Triangles nothing can see are dropped (`finish({ cull })`). A part that opens or moves against the body (a mouth, wind)
  needs `whole: true` or `occludes: false`, or it has holes once it moves.
- Same budget: the build refuses over 40k triangles. `tris` per surface is the knob.
- **How to do it well: [SCULPTING.md](SCULPTING.md)** (the process, recipes, budget and mistakes, from Zenryu).
- `compare.mjs` works on the GLB; `measure.mjs` on the art. `stance.mjs` renders the scad and does not know sculpts: use
  `look.mjs <id> --views 0:0,0:89`.

## Rigging and animation

A creature with a `rigs/<id>.mjs` gets a skeleton and animation clips: `node src/rig.mjs <id>` (or `--all`) reads the
built `<id>.glb` and writes `<id>.rig.glb`, which `index.json` serves in its place (`rig: true`). `build.mjs` re-rigs
after rebuilding such a creature. The rig works on the GLB, so it needs no OpenSCAD.

A rig file authors everything in the scad's own coordinates (Z up, facing -Y, +X the creature's left) and exports
`joints` (pivots, parents, rest rotation / scale), `assign(centroid, rgb)` (which joint each triangle belongs to),
`extras` (boxes and ellipsoids added to the mesh, e.g. eyelids and alternate eyes) and `clips` (`pose(t, u)` per clip,
sampled at 30 fps). Most rigs start from a body-plan template in `rigs/lib/` (biped, quadruped, bird, floater,
serpent: `rigs/joeyjab.mjs`, `moflame.mjs`, `puffinch.mjs`, `malice.mjs`, `serpyre.mjs`); `rigs/flowbot.mjs` is written
by hand. How each model sits in its GLB comes from `frames.json`, which `build.mjs` keeps (`--frames` refreshes it
without a rebuild); `rig-parts.json` keeps the triangles per joint, so a re-rig after a scad change warns when an
`assign` rule stops matching. The game plays the clips by name: `idle`,
`walk`, `idle_*` fidgets and one per battle pose (render IMPLEMENTATION-NOTES "Rigged creatures"). Check the result in
the render sandbox: `?demo=rig&species=<id>`. Before rigging a new one, read [ANIMATING.md](ANIMATING.md): the
findings from Flowbot (rotation signs, pivots, planted feet, expressions, pitfalls, how to check and film it).

## The NPC set (`--npc`)

`--npc` on `build.mjs` / `rig.mjs` switches to people and props (2026-10-28: the Mire Route foosball club): sources in
`scad/npc/` and `rigs/npc/`, output in `packages/client/public/npc-models/` with its own `index.json` (rigs only: the
static inputs live in `glb/npc/`, the bookkeeping in `frames.npc.json` and `rig-parts.npc.json`), drawn by render
`stage/npcModels.ts`. Same conventions, three differences: 1 unit = 1 cm, the GLB keeps the scad origin in x / y (a
person's feet, a table's centre; no re-centring) so the game can place models against each other (`frames.npc.json` records `cx` / `cy` = 0), and files starting
with `_` are shared parts that `--all` skips.

- `scad/npc/_human.scad` + `rigs/npc/_human.mjs`: the shared parametric person (body, memoji head, hair / beard styles,
  clothes) and its rig helper (22-ish joints, 2-bone IK for arms and legs, the playing `idle`, `talk`, `cheer`, and
  `h.fidget` for a character's own `idle_*`). A character file is one `human(...)` call plus props and fidgets;
  `fb_king_klinker` is the worked example.
- `foosball_table`: a joint per rod (spin + slide), the ball and the two score beads; `idle` is a match loop,
  `idle_goal` / `cheer` a goal each way.
- Each person's height (max z - min z / 100) is their `heightM` in content `data/foosball.ts`; rebuild, then update it.
- Team Ewamon HQ (2026-10-30, `mirevale.house5`): `ewa_red1`, `ewa_mohaned`, `ewa_yasser`, `ewa_yasin` and the static
  `ewa_desk` set (desk, chairs with jackets, monitors, props). The people are built standing like the others but
  rigged seated: `rigs/npc/_seated.mjs` swaps `human()`'s playing loop for a typing loop (hips back and down onto a
  46 cm seat, vertical shins over the feet, hands on the keyboard) and adds a seated `talk` and `cheer`; the desk
  contract (seat, desk edge, keyboard, mouse, screen, in the person's own frame) is at the top of that file and the
  seat positions in the desk frame at the top of `ewa_desk.scad`. Their `heightM` is still the standing frame height
  (the scale), not the seated one. Shared parts (collar, headset) live in `scad/npc/_ewa_team.scad`; `_human.scad`
  gained `sleeve = "rolled"` and the beards `"trim"` and `"goatee"`. The monitors show Red1's original 2022 sprites:
  `node scad/npc/gen-ewa-screens.mjs` turns the old repo's PNGs into the committed `scad/npc/_ewa_screens.scad` (one
  module per sprite, merged pixel runs, `a` = GLOW or NOGLOW), so builds never need that repo. `ewa_hq_front` is the
  house's outside (static, origin = the door's centre on the wall plane): the team logo (`ewa_logo`, 48 px) on a
  blade sign, a plank sign, a bike rack, a pallet bench group and string lights; its header lists the kept-clear
  zones and the collision rects.
- Rigged parts are whole closed shells: a prop that touches a part of another joint fuses into it
  (`HUMAN_DEBUG=1 node src/rig.mjs --npc <id>` lists shells per joint). Build before rigging (the frame comes from the
  build cache).

```bash
node src/build.mjs --npc fb_king_klinker      # scad -> glb -> rig.glb + previews/fb_king_klinker.png
node src/build.mjs --npc --all
```

## The people (`--trainers`)

Every person of the game (players, NPCs, trainers, rivals) is a sculpt too (since 2026-12-23; they replaced the KayKit
characters). `--trainers` on `build.mjs` / `rig.mjs` and the checks switches to them: sources in `sculpt/trainers/` and
`rigs/trainers/`, rigged GLBs in `glb/trainers/`, bookkeeping in `.cache/trainers/`. `src/people.mjs` packs those for the
game into `packages/client/public/people/`.

- `sculpt/trainers/_human.mjs`: the person kit (proportions, face, hair, clothes, hands, boots, orbs). The other `_*.mjs` there
  hold what a few people share (`_livery` the Provision's coat, `_drapes` cloaks and skirts, `_elders`, `_road`, `_rough`,
  `_workmen`).
- `sculpt/trainers/<id>.mjs`: one person; exports `P` (their build), `RAMPS`, `make({ ramps })`, `build()` and, for a child,
  `SCALE`. `bastion_forge`, `drifter_dusk`, `forager_tide`, `stonewright_tide` and `stormrunner_dusk` are the palettes of
  player bodies: the same `make` with other ramps.
- `sculpt/trainers/_versions.mjs`: other people in the same clothes. `forager-v2` is the forager's sculpt and rig with another
  skin, other hair and other colours; there is no file per version. 49 of them.
- `sculpt/trainers/cast.mjs`: which look id of the content wears whom (`LOOK_OF`), who stands taller or shorter (`SCALE_OF`)
  and `CAST`, all 75 models (21 people, 5 palettes, 49 versions).
- `rigs/trainers/_people.mjs`: the shared rig: the joints under the names the game poses by, the clips `idle idle_look walk jog
  run wave cheer throw flinch use`, and what hangs. A person's own rig file gives the rest pose and their extras.
- `rigs/trainers/_gait.mjs`: the feet and the numbers of the walk (up to 2 m/s), the jog (the game's 4.2) and the run (its 7): how far a cycle goes, so
  how many steps a second. A person's `gait` holds their manner as factors on it (`reach lift bob twist wind`, `lean` in degrees). After a change:
  `node src/rig.mjs --trainers <id …>` (no sculpt is rebuilt), then `people.mjs`.

```bash
node src/look.mjs trainers/witness --out <scratch>/a.png    # a quick look, no build
node src/build.mjs --trainers witness                       # sculpt -> glb/trainers/witness.rig.glb
node src/trainers-all.mjs --all                             # everybody, six at a time (--versions, --jobs 4, or ids)
node src/people.mjs                                         # pack all of them + people.json (ids: only those again)
node src/check/versions.mjs <scratch>/v.png forager healer  # each person beside their versions
```

`people.mjs` needs the frame of each person it packs (`.cache/trainers/frames.json`, not tracked): in a fresh checkout build
them first. It stands each person on their feet, adds two lighter bodies (about 7,000 and 2,200 triangles) on the same vertices and
skeleton, measures how fast each gait's planted toe moves, and removes GLBs nobody wears any more. The files have their own
line in `pnpm audit:assets -- --bytes` (24 MiB; 15.6 used on 2026-12-23).

**Acting** (cutscenes): the clips `talk_a talk_b point sit kneel look_up hand_over bow shocked crouch`, and `bench sweep` for the townsfolk, are written once, in
`rigs/trainers/_acting.mjs`, and shipped as one file for the whole cast: `node src/acting.mjs` writes `people/acting.json` (85 KB),
its row in `people.json` and each person's `eyeM`. Nobody is rebuilt for it. The game lays them over each person's own stance and solves
the legs with that body's bones (render `stage/acting.ts`). What hangs is found by its joint: cloth and hair fall straight down when
the body leans if the joint is named `coat tail robe mant train sash cape cloak wing apron scarf hair beard braid stray`, so
keep to those names. Look at them in the render sandbox: `?demo=people&cast=<look>,<look>`, then `__ewaSandbox.part3.act(...)`.

A new person: the sculpt, the rig, a row in `LOOK_OF`, the look id in content `LOOKS`, then build and pack. A new version: a row
in `VERSIONS` and the count in content `LOOK_VERSIONS` (`packages/content/test/people.test.ts` compares them). How to sculpt
one: [SCULPTING.md](SCULPTING.md), "People".

## The cutscene set pieces (`src/scene-build.mjs`)

Things the story names and a film needs beside a person: the old hedge, the Grove-Stone, the Grey Year memorial, the ledger on its lectern, the
great lens, the wall of orbs, sacks of grain, and what a hand holds up to the camera. Sources in `sculpt/scene/<id>.mjs`, output in
`packages/client/public/scene-models/` (`<id>.glb` + `index.json` with url, bytes, hash, triangles, `sizeM` and `parts`), drawn by render
`stage/sceneProps.ts`. They are not in a `ZoneDef`: a scene places them.

```bash
node src/look.mjs scene/<id> --span 60 --centre 0,0,20 --out <scratch>/a.png    # a quick look, no build (back faces are culled, as in the game)
node src/scene-build.mjs <id>                                                   # sculpt -> scene-models/<id>.glb, index.json
node src/scene-build.mjs --all
```

- Unlike a creature a piece keeps its size: metres, the origin at the foot's centre (a handheld: at the grip), front +Z. A file picks its own `unit`
  (units per metre) so the piece is 40 to 120 units long; the kernel's tolerances are made for that.
- `sculpt/scene/_kit.mjs` adds boxes with worn edges, turned profiles (`lathe`), sheets, flat strokes (ink, carving) and the ramps shared with
  the people's brass and leather. Joints are rigid parts, no skin and no clips: `K.joint('disc', at, { parent, basis })`, then `K.on('disc')`.
- `COLOR_0` alpha is the glow mask; `_GLOSS` says how polished a spot is (per ramp: brass, iron, glass).
- At most 6,500 triangles a piece (about 2,000 for what is held), 1.5 MiB for the folder (`pnpm audit:assets -- --bytes`).
- The names on the memorial, the ledger, the chart and the card are strokes, never letters.
