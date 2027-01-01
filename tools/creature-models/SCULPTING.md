# Sculpting an Ewamon

How the best-looking creatures here are made, written down after Zenryu (2026-12-22, the user: "im blown away by the
results"). Read this whole file before sculpting; `sculpt/zenryu.mjs` + `rigs/zenryu.mjs` is the worked example and the
bar. `MODELLING.md` still holds for what to take from the sprite and for the stance; `ANIMATING.md` for the clip contract,
the rotation signs and the pitfalls.

A sculpt is a JS file, `sculpt/<id>.mjs`, that builds the creature from blended distance fields, swept splines and
painted vertices. No OpenSCAD, a build takes seconds, and it brings its own smooth skin weights. If both exist,
`build.mjs` uses the sculpt over the scad.

## What made the difference

1. **Blended masses, not stacked balls.** Muscle, cloth and snouts are fields joined with a blend radius `k`. Big `k`
   (1 to 2.5) for masses that flow into each other, small `k` (0.1 to 0.3) where the art draws a crease.
2. **Fur, feathers, flames and spikes are swept strands**, laid in overlapping rows that follow one flow, in clumps of
   two or three so the tips split. Never a flat plate or a cone.
3. **Colour comes from a ramp, dark to light, taken from the sprite's own shades**, and shading walks along it: a shadow
   on white fur is the sprite's blue, never grey. Creases, ridges and baked occlusion drive it.
4. **The face gets the most time.** Brow, eye socket, eye, snout, lip line, nostrils, teeth, a jaw that opens. Its
   expression has to read at 200 px.
5. **Looking hard and often.** Zenryu took about twelve passes. Every pass names what is wrong before touching anything.

## The loop

From `tools/creature-models/`:

```bash
node src/look.mjs <id> --ref --out <scratch>/a.png                            # sprite front, back | model, 3 views, ~5 s
node src/look.mjs <id> --span 15 --centre 0,-5,32 --views 30:8,0:4,80:5 --out <scratch>/face.png      # a close-up
node src/build.mjs <id>                                                       # GLB, frame, previews/<id>.png, rig
```

1. **Study.** `.cache/ref/<id>.png` (front | back), `.cache/measure/<id>.png` (the art on a grid, 40 units tall, with its
   palette; `node src/measure.mjs <id>` makes it), and crops of the face scaled up 4x with nearest-neighbour. Write the
   checklist at the top of the sculpt: every part, its colour, what the back shows.
2. **Block in** the whole creature in one go, every part, then look. The silhouette and the proportions come first.
3. **Refine** with `look.mjs`: the face up close, then hair and hands, then the back. Read the picture before editing.
4. **Rig it** and look at it **in the game's renderer** (below). The game's light is flatter and its camera higher (about
   30 degrees down) than `look`'s, the type colour adds a rim, and glowing parts bloom. So: paint more contrast than
   looks right in `look`, keep whites white, and keep glow small.
5. **Look at every clip.** `node src/pose.mjs <id>` shows twenty moments of all clips in the software renderer, in 15 seconds and without the GPU
   (`--clip faint:8` steps through one). Arms up, mouth open, bowed head and deep crouch show what the rest pose hides.
6. **Test the motion:** `node src/check/motion.mjs <id>` finds loops that jump where they close and joints that snap within a
   frame. Stills never show either (it caught backward-snapping knees in three rigs that had passed every sheet).
7. Two or three rounds in the renderer is normal. Stop when it reads as the sprite come alive, not when it builds.

### Look (in the game's renderer)

One sandbox serves everyone (port 5191; if nothing answers there: in `packages/render`, in the background,
`EWA_SANDBOX_NO_HMR=1 npx vite --config vite.sandbox.config.ts --port 5191 --strictPort`). Each session or agent runs its
own headless Chrome in the background, on its own port and profile:

```bash
"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --remote-debugging-port=<port> --enable-unsafe-webgpu \
  --enable-gpu --ignore-gpu-blocklist --window-size=1440,900 --user-data-dir=<scratch>/chrome-<port> about:blank
# from the repo root: the sprite + 11 standard moments in one sheet (about 15 s)
SPECIES=<id> OUT=<scratch>/sheet.jpg node scripts/cdp.mjs tools/creature-models/src/check/shots-steps.mjs --port <port> --shots <scratch>
# closer, chosen moments
SPECIES=<id> OUT=<scratch>/close.jpg DIST=3.2 W=760 CY=0.42 COLS=2 TILE=800 REF=0 LIST='[["idle",0,-0.9],["celebrate",0.55,-0.7]]' node scripts/cdp.mjs …
```

Stop your Chrome when you are done, before any test run.

## The kernel (`src/sculpt.mjs`)

- `field(lo, hi, voxel)`, then `.add(prim | [prims], k)`, `.sub(prim, k)`, `.and(prim, k)`, `.warp(lo, hi, fn)` (push the
  surface out by a function: folds, ridges). Prims: `ell(radii, at, basis?)`, `cone(a, b, ra, rb)` (a capsule), `rbox(half,
  at, r, basis?)`; `both(prim)` mirrors. Voxel 0.14 to 0.16 for a head or hands, 0.25 for a body, 0.3 for a hidden mass.
- `S.surface(name, field, { tris, paint, skin, … })`. `paint(p, n, { cav, ridge })` returns `{ m: ramp, s: 0..1, glow? }`; `cav`
  is how closed-in the point is, `ridge` how much it sticks out. `s: 0.97 - 1.2 * cav + 0.1 * ridge` is a good start.
  `crease` sets the size of the creases it sees, `ao` how much the baked occlusion darkens the part, `place: placeAt(at,
  axes)` puts a part built in its own frame (a head, a hand, a foot) on the body.
- `S.sweep(name, { pts, seg, sides, up, width, thick, round, bump, paint, skin })`: tails, horns, ribbons, bands, wind. `weave:
  true` with a chequered paint reads as scales.
- `sculpt/lib/parts.mjs`: `lock`, `clump` (fur), `wrap` (wound cloth), `pastBend` (smooth weights over a joint), `chainW` (weights
  along a tail). `S.finish({ aoGain, lift, cull: 0.004 })` bakes the occlusion, colours the mesh and drops what nothing sees.
- Every random number comes from `rng(seed)`: the same creature on every build.

## Recipes

- **Mane / plumage / flames:** rows of clumps on a hidden mass, front rows short and standing out, back rows long. Each
  leaves the skin outwards (`dir`), then bends with the wind (`end`). Roots dark, tips and the outer 70 % light, undersides
  light too (you see them from behind). Let a row's tips cover the next row's roots, or a dark slot shows.
- **Eyes:** a carved socket painted ink, a separate flat ellipsoid in it with `glow: 1` and a slit pupil by paint, on its own
  joint, so the rig shuts it by flattening it. The brow overhangs it.
- **Mouth:** the jaw is its own surface on a `jaw` joint, with a carved, painted inside, a tongue and teeth. Mark head, jaw,
  teeth and tongue `whole: true`, or the hidden-triangle cull leaves holes when it opens.
- **Fists:** `arms()` in Zenryu: a palm box and four fingers of capsules added with almost no blend, so creases stay.
- **Cloth:** one bagged field plus `warp` with a few sines: rolls stacking at the cuffs, creases fanning out of the joints.
- **Forms** (`_majin`, `_tenjin`, `_rage`, relics): the base file exports `make(opts)` and the form's file calls it with what its art
  changes (ramps, hair, pose numbers, extra parts), so both share one body. When the base is still a scad, the form is a
  sculpt of its own.
- **Bare muscle** (`titanox`): a list of spindles (a to b, width, thickness). One field blends them; the paint finds the
  nearest one and runs fibres along it, dark where two are equally near. Fan a breast or a back to one insertion: parallel
  bundles read as a rib cage.
- **Lines on the skin** (veins, cracks, runes, tattoos, seams, gold): never per-vertex paint, which comes out jagged. Drop points
  onto the field and lay a thin strip there, about four points per segment: `vein`, `crackLine` + `snap`, `decal`, `onto`.
- **Armour:** push the body's own field out inside an outline (`shell` + `rim`): it fits and takes the body's weights. Overlapping
  plates: a saw `warp` along the limb, painted dark where one slides under the next (`lames`). A gold edge is a thin tube
  run round the plate; painted on, it smears.
- **Ice, crystal, chipped stone:** flat facets with a colour each (`facet` + `mark`, `shard`, `blade`). About three vertices per
  triangle, but 900 flat ones look richer than 3,000 smooth ones. Cracked stone is Voronoi cells used for both `warp` and
  `paint` (`cell`, `bark`), with `colour` about 2.4 or the seams smear.
- **Capes, wings, membranes:** one parametric sheet, both faces, thinning to its rim (`kit().sheet`, `drape`).
- **Chains between two moving things** (`necrion` `chain`): weight a whole link to both ends by its place on the chain. Give it more
  links than it needs at rest, or it breaks into dots when the arms go up.
- **Closed rings:** run the spline one step past the start at both ends, or the seam shows as a notch.
- **Spare faces and props** (happy eyes, an open mouth, a little galaxy): model them inside the body and let a clip move them out.
  `whole: true, occludes: false`.
- **Drawn roaring:** sculpt the jaw open and let the clips close it, so the roar is not stretched.

- **Two colours with a clean edge** (masks, bellies, caps, waistcoats): painted borders come out as saw teeth. Copy the field, push it
  out 0.05 to 0.35, cut it with a shape (`and`), make it its own surface; paint the body under it in the same colour. On a
  swept tail: a thin skin whose rim is the edge (`tail` in `sculpt/blotkit.mjs`).
- **Eyes that shut:** never paint the socket on the head. The dark rim belongs to the lens, over a shallow bulge in skin colour, so
  the shut eye has a real lid; the lash line is a dark curve on it. Flatten a glowing eye in depth too, or hide it: from 30
  degrees up a slit still shines.
- **A mouth that fits:** copy the head's field, cut both copies along one lip surface, subtract the same cavity from each. A throat
  piece weighted half head, half jaw; a redder ramp than looks right, the rim light turns dark mouths green.
- **Short fur:** flat locks grown out of the skin's own field, pointing along the skin (`tuft` in `sculpt/bramblecub.mjs`), starting and
  ending in the hide's mid-tone, colour patches by position. Random colour per lock reads as leaves.
- **Fire:** a few S-curved licks blended into one field, coloured by how far up its own lick a point lies (`flames` in
  `sculpt/flampling.mjs`, `crown` in `sculpt/infernomorel.mjs`). **Smoke:** many thin tongues that taper early; its foot on its own joint.
- **Cut stone:** an ellipsoid cut by one plane per direction, seams as decal strips, one joint per block (`hull` in `sculpt/shardling.mjs`).
- **Faces of light:** two stacked decals, a rim and a heart, each expression on its own joint; yellow at `glow` 0.2.
- **Fins and ears:** full, and never edge-on to the camera: the leading ray back and up, the trailing one out and forward; an ear stands
  up as much as out, or it reads as a card stuck on the head.
- **Calm base, roaring form:** keep the form's clips and remap the jaw in a wrapper (`calm` in `rigs/castlemaw.mjs`).
- **A mouth in one skin** (`openMouth`): sculpt the head shut, swing the lower half open inside the field, carve one cavity, weight the skin
  smoothly to `jaw`; turning the jaw back by the open angle shuts it exactly. The muzzle needs a real chin, and no neck may reach into
  the cavity. A long narrow muzzle: `jawOf`, or its hollow breaks out through the sides.
- **Eyes from stacked discs** (`glassEye`): rim, white, iris, pupil and glints as separate small ellipsoids. Clean edges for 300 to 450
  triangles where a painted lens takes 1,200 or more. A lid bulge is never thinner than two voxels, and a blinking eye keeps its depth
  until it is nearly shut. One big eye without a mouth: lashes on the shut line, or it reads as a smile.
- **Eyes and mouths exactly on the skin:** list the blended masses once, as a function at module level (`skinOf` in `sculpt/lib/skin.mjs`, `eyeOn`),
  so the frames can be worked out from it and exported to the rig.
- **Scales, runes, cells:** small flat meshes laid on the skin stay crisp for 6 triangles each (`coat`, `runes`). Out of hollows, and stop
  before the knee. Belly plates that slide take their weights from where each point ends up, over skin in the plates' own colour.
- **Bent signs of light:** no right-angled hooks round a middle and no stem with two arms: at game size they read as swastikas and
  worse. Rings, dots, dashes, one curl, a leaf. Look at them small, from behind and mirrored.
- **Cloth that hangs torn** (`pleats`, `torn`, `rags` in `sculpt/ignispectre.mjs`): one distance from the body's axis with uneven creases
  round it and the edge cut by reach. Strips blended together are an octopus.
- **Wool:** combed locks with one direction, covering the skin about twice over (four times is mush), the valleys only one step darker than
  the tops; build one flank and mirror it, never across the breast. **Down:** a smooth body with small flat tufts,
  pointed at both ends, in the body's own tone; long and sharp only on the crown and the outline.
- **Wings:** each feather faces across the line between its neighbours' tips, or the back view is a row of wires. A wing that must be
  both folded and open: a second, open pair waits small inside the body and grows out as the first shrinks (`gustling`).
- **Stone:** let the Voronoi cell return its own middle and choose the colour by that, so colours end on a seam (`blocks` in
  `sculpt/embrock.mjs`); give the seeds different weights for big and small stones (`cobbles` in `sculpt/pebblit.mjs`), about 0.1 apart
  for fitted plates. Dark rock keeps the sprite's own greys with a little warmth. Ice plates: cut each into kites, a tone per kite
  (`hull` in `sculpt/coldplate.mjs`). A fist of ice: smooth with painted creases, then flattened (`chisel` in `sculpt/glaciarm.mjs`).
- **A tube that loops and lies on the ground:** the sweep carries its own `up`; work out the belly colour separately.
- **Overlapping plates that slide** (beetles, larvae): parametric sheets with a rolled lip, one joint each (`plateOf` in
  `sculpt/grubolt.mjs`), 200 to 400 triangles. The body under them at 0.93 of their radius and less at the ends. Bark plates: broken hind
  edges and grooves along the length (`sculpt/resilithorn.mjs`); smooth tubes stay a grub however they are painted.
- **A mouth that is the whole head** (`trapOf` in `sculpt/snapling.mjs`): define it shut and let one `fold(p)` map every open point back, so
  skin, lips, teeth and weights agree. The neck that shows inside the open jaw gets a black lining that moves with the jaws, its normals
  pointing out of the mouth. **A ball that splits along a zigzag** (`sculpt/nerohat.mjs`): hinge it at the back and tip the upper half up.
  **Drawn shut, but it must open:** sculpt it open by an angle about its hinge; turning it back by that angle shuts it lip on lip.
- **A skull or mask set into a body:** hollow the body out behind it and line the hollow in its glow or skin colour, never black, or a slit
  or a false eye shows as soon as it moves.
- **Big flat eyes on a round body:** push the finished eye onto the skin point by point (`layOn` in `sculpt/snowlet.mjs`), or sink the lens by a
  third of its depth. A lens laid on a lid bulge gives goggles from the side.
- **Ragged feather and fur edges:** the edge is the lowest of a list of uneven locks, and it cuts the layer (`locksEdge` in
  `sculpt/hoarfrowl.mjs`). A soft hint of feathers: `tuft` (`sculpt/seedrift.mjs`) with `round` 0.1 to 0.3, almost flat, almost one tone.
- **Steel feathers:** four flat facets per segment with a tone each (`steelBlade` in `sculpt/alloylark.mjs`); behind a head they stand up along the
  skin (`shingles`).
- **Turtles, moss, plants:** `shellOf`, `cushion`, `sprout`, `grass` in `sculpt/mossling.mjs`, `daub` (mud, moss, slime) in `sculpt/mudbub.mjs`,
  leaves with crisp veins `veinLeaf` in `sculpt/snapling.mjs` (250 to 450 triangles each, so the kit's `leaf` for bushes). Moss down a spine is
  about ten uneven blobs; one tube is a racing stripe. Paint greens towards olive, the game turns them emerald.
- **Flat fins and rags from an outline** (`finOf`), **a coloured skin with a clean edge** (`inlay`), **a wide toothed grin round a head** (`grinOf`): all in
  `sculpt/gnashfin.mjs`. Saw teeth along such an edge: the outline is not a true distance (divide by its slope), the edge fades to nothing
  (give it a step), or the paint below reaches past it (stop it 1 unit inside).
- **Ghosts of cloth and fire:** `licks`, `fire`, `gown`, `clawHand` in `sculpt/darkone.mjs`. Neighbouring tongues share colour softly, or a seam
  shows. Fire round a hem is a filled heap with leaning tongues that never flattens in a clip; a ring is a paddling pool.
- **One eye:** near the middle of the face, lashes on the shut line. **Black skin:** the lash line is light (ember, gold, steel).

- **Armoured limbs** (`limbPlate` in `sculpt/ironcarab.mjs`): four or five plates of different length and turn, hardly flared, hems in uneven
  points, the upper end drawn in over the joint. Equal rings are a caterpillar, flared hems are sleeves.
- **Lightning** (`sculpt/flowbot.mjs`): a few flat zigzags in one plane from one point behind the back. A resting bolt shrinks to three quarters.
- **A beak seen from 30 degrees up** is narrow at the root and gets its size from top to bottom. A nose horn starts well in front of the face.
- **A leaning body:** model it upright and place it turned, plates included (`wrapOn` with `place` in `sculpt/alloylark.mjs`); head and wings stay
  in the world.
- **Hair that hangs** (`hang`, `curtain` in `sculpt/tuskling.mjs`): start each lock under the skin by its own thickness, let it lie flush, lift only
  the tip; a hem over a belly lets go of the skin early. **Snow on fur:** push the finished fur out inside an outline (`crust`), wide and thin.
  **A trunk:** its own field and joints, its first stretch also in the head's field (`trunkOf`). **A mouth under a snout:** cut the jaw's exact
  shape out of the head and hang that piece on `jaw` (`chops`).
- **A coat of long strands** (`fibres` in `sculpt/fibrostis.mjs`): work the flow out again at every step, narrow and long; short and wide is
  feathers. From the face round the head and down the nape in one flow, or the head is a mushroom.
- **Clouds** (`drifts`, `wisps` in `sculpt/gustuff.mjs`): small puffs clustered round the rim of big ones. Equal puffs are grapes, a clipped neck and
  a ball tail are a poodle. Broad lapping strokes for a cloud mane. A woolly tail belongs in the body's own field, puffs over the join, or a
  dark pit shows under it. Down laid in turn round a limb is a twisted rope: leave side and size to chance.
- **Fitted stone** (`plates` in `sculpt/scraphog.mjs`): hand-placed seeds with a weight each, very different sizes. **Glowing seams**
  (`sculpt/meteorb.mjs`): cut the shell along the gap over a ball of light; thin, uneven, always three plates at a corner, never a
  cross of four, and those corners far apart (`PLATES` searches the seeds for it), or they still look like a cross.
- **Machines** (`Forge` in `sculpt/trenchtusk.mjs`, `plate` in `sculpt/cryptorb.mjs`): flat faces, a black gap, a worn edge, rivets; borders round whole
  plates only. Paint metal with a second light from behind (`lightOn` in `sculpt/ultraze.mjs`), or its back is a black hole.
- **Leaves wrapped round a body** (`leafOn` in `sculpt/sproutgrub.mjs`): thin shells of the body's own field inside a leaf outline, each a little further
  out. **Leaf or insect wings** lie over the abdomen like roof tiles, or from behind they are lines over a bare back.
- **Flags, words, emblems** (`stamp` in `sculpt/yaschamp.mjs`): pixel art laid on cloth as crisp tiles, 20 to 130 triangles each.
- **Butterfly wings** (`sculpt/pyremoth.mjs`): four `finOf` skins on one curve, each a little thicker: every colour ends in a clean line.
- **Fire moves in the game:** list the creature in `src/fire.mjs` (which ramps and parts are flames), or its fire stands still. The build marks those
  vertices and adds loose licks; the sculpt's own shape stays the heart of the flame. `still` for a flame beside an eye, `tint` for one that comes out too pale or too red.
- **Streaming fire** (`trail` in `sculpt/moflame.mjs`): colour by height, streaks along its length. Licks part as they rise; look for holes from all sides.
- **Hoods** (`hoodOf` in `sculpt/umbrit.mjs`): the dark inside is a nearly flat dish. **Torn hems:** many thin strips in two rows, uneven.
  **Long hair:** one combed curtain, only the ends curl free (`sculpt/stellaria.mjs`).
- **A clean colour edge** (`skinPatch`) and **an eye pressed onto a round head** (`layEye`): both in `sculpt/burrowyrm.mjs`.
- **A lid that blends in:** copy the field before the socket is cut and use the copy as the lid. **A rim lit from one side:** step towards the
  light and colour it only where the next plate is in reach; by distance to the seam every plate gets a frame.
- **Points and scree:** a round spike at the camera is a knob with a dot in it, so jaw corners and brow points are flat blades. Scree that runs out
  into a back takes its thickness from the body's own field, down to nothing.
- **Smoke and dust** never stand still as solid shapes (horns, slugs): a clip brings them out, and they are gone before `faint` ends.

### The kit

**Import helpers from `sculpt/lib/kit.mjs` and `rigs/lib/kit.mjs`, never from another creature's file.** (The first 45 still borrow from
each other: editing one of those files changes its importers, so rebuild and compare them, `grep -rln "'./<id>.mjs'" sculpt rigs`.)

| For | Helpers |
| --- | --- |
| Weights | `skinBy(bones, soft)` (by nearest bone: start here, it replaces nearly all hand-written weights), `chainW` (tails, chains of joints), `pastBend`, `scaleW` |
| Fur, hair, plumage | `strand` / `lockOf` (soft fur), `lock` / `clump` (Zenryu's), `flameLock` / `flameClump` (manes that lick), `stream` (fur, water, cloud or fire along a path), `feather` |
| Leaves, wood, stone | `leaf`, `bark`, `plate`, `rock`, `cell` + `crack` (cracked stone) |
| Ice, crystal, metal | `shard`, `blade`, `facet` + `mark`, `gem`, `shell` + `rim` (armour off the body's own field), `panel`, `chain` |
| Lines on the skin | `decal`, `vein`, `cracks`, `crackLine`; points on it: `snap`, `settleOn`, `onto`, `hit` |
| Sheets | `kit(S, ramps)`: `sheet` (cape, wing, membrane, fin), `star`, `push`; `drape` (cloth off the body), `disc`, `skyRamps` + `sky` |
| Fire, smoke, curls | `tongue`, `blaze`, `fire`, `wisp`, `curl`, `arc`, `spiral`, `rope` |
| Faces | `mouthOf` + `throat` (a mouth that opens as one muzzle) |
| Rig | `planted` (two feet), `fourPaws` (any number of legs), `armPoser`, `striker` (arms that also aim a weapon), `fighter` (every clip of a standing brawler), `eyeSlits`; body plans in `rigs/lib/` (`bird`, `fish`, `floater`, `insect`, `quadruped`, `serpent`, `biped`, `fly`) |

**The second kit, `sculpt/lib/kit2.mjs` and `rigs/lib/kit2.mjs`** (from wave 2; the files it names must never import it):

| For | Helpers |
| --- | --- |
| Dragons | `dragonEyes` + `eyeFrames` + `lidOf`, `jawOf`, `gums`, `fangs`, `claw`, `clawArm`, `antler`, `runes`, `batwing`, `sail`, `coat` (scales), `over` (a second skin with a clean edge), `flower` |
| Furry beasts | `openMouth`, `glassEye`, `foxEar`, `combed`, `pelt`, `shag`, `collar`, `nape`, `maneRow`, `brush` and `fanTail` (tails), `wool`, `cloven`, `claws` |
| On the skin, `sculpt/lib/skin.mjs` | `skinOf` (masses as a function before the build), `eyeOn` (an eye's frame on it), `patch` (a colour with a clean edge), `sm` |
| Rig | `drake` (every clip of a winged beast on two, four or six legs), `beast` (every clip on four legs), `wolf` (on two), `lying` (a tail that rests on the ground) |

**Whole-body rigs from wave 3** (every contract clip; still in a creature's own file, so rebuild and compare its importers after an edit):
`critter` (two legs, `rigs/gnashfin.mjs`), `saurianRig` (`rigs/tidespine.mjs`), `bug` (six legs, `rigs/ironcarab.mjs`; planted legs with `gait`,
`rigs/resilian.mjs`), `steelBird` (wings held up, `rigs/alloylark.mjs`), `spirit` (a hovering ghost, `rigs/darkone.mjs`), `jelly` (`rigs/glowtent.mjs`).

## Rig

- Export the pivots (`J`, tail points and so on) from the sculpt and import them in `rigs/<id>.mjs`: they cannot drift apart. A
  sculpted rig has no `assign` and no `extras`: only `joints` and `clips`.
- `rigs/lib/pose.mjs`: `planted(LEG)` for feet that stay put (knees by IK), `armPoser(J, poses)` for arms through named poses,
  `eyeSlits`. `rigs/lib/limbs.mjs`: `legIk`, `aimArm`. The body-plan templates (`biped`, `quadruped`, `serpent`, `floater`, …) still work: pass
  joint names and layer with `merge`.
- All the contract's clips (`idle walk windup lunge hurt recoil faint celebrate enter exit`), `idle_look`, and one or two fidgets that
  show who this creature is. Battle clip lengths are fixed (ANIMATING.md).
- Move what hangs: hair, cloth, tail, wings, chains each get joints and follow through. `springs()` in `rigs/lib/spring.mjs` works that out by itself (spring bones with
  wind, a floor and limits, loops closed). A weapon in two hands: say where the blade is and solve both arms from it (`hold` in `rigs/bankaiser.mjs`).
- Anything orbiting the body must not cross the face. Let it swirl to and fro rather than run round.
- **The game looks down from 30 degrees.** A bowed head shows only its crown: bow with the chest and keep the head nearly level.
  Hats, crests and brows hide the face: tip them back (`look.mjs --views 0:30`). Emblems sit low, under a raised head.
- What hangs from the chest (scarf, mane, wings, halo) follows its bow: turn it back by about as much as the body leans.
- A clip that lowers the root lowers the tail and coils too: lift the first links in `hurt`, `faint`, `enter`. Lift a raised tail with
  its first two links only. Nothing may hang below the soles at rest: the frame stands the creature on its lowest point.
- Digitigrade feet: raise the ankle by how far the toes swing down. Always shoot the walk **from the side**.
- Weapons: `aimArm` turns a fist the shortest way, so say where the blade points and let the wrist make up the difference.
- **A paw that goes from the hip to the head:** use `swingArm` (`rigs/lib/marmot.mjs`), not `aimArm`. The shoulder turns the plane of the bend along and the elbow only opens or
  closes; `aimArm` keeps the shoulder from rolling, and then the elbow turns inside out.
- **The floor:** `node src/check/ground.mjs <id>` finds hands, swords and tails that dip under it; the sheets cannot show it. Solid parts
  at most 1.5 deep. In a deep bow point the arms forward and slightly up in the chest's frame; `clear` in `rigs/acier.mjs` turns a
  wrist just enough for a blade. It names only the lowest part: a drip can hide a hand. Loose props hang off `root`: give back in
  `faint` what the root sinks.
- Knuckle-walkers: plant the fists with `legIk` through the chest's transform (`fists` in `rigs/thundrum.mjs`). Tails run along +Y: `rx > 0` lifts.
- Pivots are static: anything set inside `build()` is undefined for the rig, and a failed rig step leaves the old GLB: read the output.
- Flames on a hand need an `upright` joint that undoes the turns above it. Hovering creatures need no IK: export `GROUND`.
- Before replacing a `rigs/<id>.mjs`, check who imports it (`grep -rn "'./<id>.mjs'" rigs`): a form's rig may reuse it. Move what the
  other still needs into its own file first and re-rig it; its GLB must come out byte-identical.
- Loose props under planted feet tilt and sink with the root: take the root's transform back out (`free` in `rigs/starwhim.mjs`). What
  hangs or lies: undo the turns of the joints above it (`plumb` in `rigs/corvlet.mjs`, `still` in `rigs/puffinch.mjs`).
- Long-footed legs: pose the hoof and the lean of the foot, then derive the joint above (`step` in `rigs/starwhim.mjs`).
- Wrists near the middle cross when wings go up: scale the raise down. A tightly folded elbow needs `skinBy`, not `pastBend`. A big
  fist that turns: its joint in the middle of the fist.
- Hair that streams back level stands up on screen like horns: let it fall by about 0.4 of its length. A fin along the spine is edge-on
  from the front: lean its rays about 40 degrees to the side the sprite shows. A crest that leaves the head has to be flat and pointed.
- Shut eyes on a round face bend into a bowl from above: short, flat lines, the outer corner lowest, a gap between the two.
- A folded wing turns about its own length as it lifts (`swing` in `rigs/hoarfrowl.mjs`), or it is a sleeve from behind. What opens (wing
  cases, a hood) and what lies under it: `whole: true`, and shoot that pose.
- Threads, chains, ribbons, a staff in a hand: undo every turn above them, and shorten them where the hand comes low (`plumb` with
  `len` in `rigs/murmink.mjs`, `staff` in `rigs/bloomsprite.mjs`).
- A sitting creature that also walks: hind paws on joints of their own off the root, tipped between soles forward and flat (`FLAT` in
  `rigs/slushpup.mjs`). Long hind feet in `drake` dig in: take 70 % of the gait's foot pitch back out. Insects lift a front foot 10 or more.
- Arms that collapse on the ground: comb the front ones aside; one that points straight at the camera is a knot. In `windup` keep the
  other arm low, in `block` it hides the face.
- Leaves or spines square to a sloping back are wires from behind: stand them up in world terms, half sideways and half back.
- A `//` comment inside a one-line object swallows the rest of the line; the rig step fails and the old GLB stays. No `rig <id>` line in the
  output means exactly that.

- Something that ducks into the ground or a box: weight it evenly from 0 at the foot over the whole depth, so it squeezes down. What hangs
  over the rim gets a joint that draws it in.
- A second skin over a body that squeezes or ducks: paint the body under it with the same paint function, up to the edge. The layers will cross.
- Loose strips under a skirt hang on the skirt's joint, not the body's, or they part from the cloth when it swings.
- What hangs swings the other way from a nod: `rx > 0` takes its lower end back.
- **A snail with a lamp** (`rigs/lib/snail.mjs`, `sculpt/lib/snail.mjs`): every clip for a body on a creeping sole, with weight as a setting. In the sculpt kit:
  `whorls` + `shellSkin` (a shell wound from one tube, its stripe cut into the mesh so the edge is a line), `skirt` (a ruffled hem or surf), `lathe` and `lantern`,
  `ballEye` (an eye on a stalk with a lid that turns over it, and a shut and a happy face). A helix that fills its own gaps: `core`.
- More whole-body rigs: `tusker` (`rigs/tuskling.mjs`), `boxer` (`rigs/joeyjab.mjs`), `winged` (`rigs/gustuff.mjs`), `scorpion` (`rigs/scorpit.mjs`), `blazing`
  (a lava saurian, `rigs/coalette.mjs`), `burning` (a fire beast on four legs, `rigs/moflame.mjs`).

## People (`sculpt/trainers/`)

The people of the game are made with the same kernel and frame, on a kit of their own (`sculpt/trainers/_human.mjs`, its header lists
it). Commands and files: README "The people (`--trainers`)". `witness.mjs` is the example to copy from.

- **Start from who they are.** Two lines at the top of the file: who this is, and "Reads as:", the five or six things somebody
  must see at 200 px (a hat like a halo, one huge gauntlet, a cloak like a moth). Everything else serves those.
- **The body** is `plan({ legs, torso, arms, wide, hips, head, limb, stance, lean, spread })`: multipliers of a slim teenager 4.3 heads
  tall. It gives the landmarks (`P.J`) that the sculpt, the weights and the rig all use. About 40 units to the bare crown is a
  grown-up of 1.56 m; a child also exports `SCALE`.
- **`person(S, P, ramps)`** gives the builders: `T.head` / `eye` / `brow` / `mouth`, `T.scalp` + `T.lock` (a cap, then broad combed
  locks over it), `T.garment` (blended masses, cut by a function, with folds), `T.panel` (a pocket, yoke or patch pushed out of a
  garment, with a clean edge), `T.ring` / `strap` / `cuff` / `line` / `tube` / `ball`, `T.hand`, `T.boot` and `T.orb` (the orbs as the
  game throws them). `T.near(['chest', 'arm*'])` limits which joints may move a part.
- **Clothes are closed shells with a hollow**, laid over a darker core where one can look in (a collar, a sleeve, a hem). Weight a vest
  by the trunk only and a sleeve by its arm; the shell of a coat follows an arm at the very shoulder and nowhere lower.
- **Eyes that shut:** `T.eye(s, { shut: true })` lays a lash line under the white, and `sinkEyes: true` in the rig sinks the flattened
  eye behind it. Flattening alone leaves a bright slit on dark skin. An aged eye (a thin lash line under a hanging fold) is in
  `_elders.mjs`, a grown man's in `_workmen.mjs`, the lines of years in the sun in `_rough.mjs`.
- **Colours wash out in the game's light**, on people more than on fur. Skin is painted redder and deeper than looks right in
  `look.mjs` (use the `SKIN` ramps, do not mix your own), greys well towards beige or they turn blue, and cloth one step more
  saturated. Judge it with `src/check/trainers-steps.mjs`: the person in a real zone of the sandbox, next to Ewamons.
- **Versions** (`_versions.mjs`): a skin, a hair colour, eyes, and the colour any ramp has in its lit middle; `dye` moves the whole ramp
  there and keeps its own light and dark steps. Export `RAMPS` and build with `{ ...RAMPS, ...ramps }`. Give everything that is hair
  (stubble, brows, a pale lock) a ramp of its own name, or it keeps the old colour. Change the big garments, not the
  trimmings: `src/check/versions.mjs` should show different people, not one person in other socks.
- **Things in the hand** hang on a joint of their own whose GLB name starts with `prop_` (`{ name: 'staff', node: 'prop_staff', parent:
  'handR', … }`): the game shrinks it away while it needs the hands (the bicycle, the surfboard, a dance, an orb throw). Things on
  the belt or the back stay on.
- **The rig** is one call, `people(P, { extra, arms, stand, hands, gait, clips, sinkEyes })`: how they stand (the weight on one leg, the
  tilt of the head) says who they are, and `extra` lists what hangs, each with a `sway`, a `lag` and a `wind`. At most 40 joints: the
  game evens every skeleton out to 48, and more than that would be a shader of its own.
- **Budget: about 25,000 triangles** (the cast runs from 23,300 to 27,400), 200 to 250 KB packed. The lighter bodies
  come from `people.mjs`. The head with its eyes and mouth takes 3,000 to 4,000; long hair is the usual glutton (a quarter of the witness).
- **Check:** `look.mjs trainers/<id>` from the front, the back and 30 degrees up; `motion.mjs --trainers <id>` (it also names the
  creatures' battle clips as missing, which people do not have) and `ground.mjs --trainers <id>`; then the renderer:

```bash
CAST='[{"id":"witness","x":0,"z":0,"yaw":0.3,"h":1.69,"clip":"walk","t":0.2},{"ewamon":"bramblecub","x":1.2,"z":0.4,"h":0.7}]' \
  SHOTS='[{"name":"close","at":[0,1,0],"dist":5},{"name":"game","zoom":1}]' \
  node scripts/cdp.mjs tools/creature-models/src/check/trainers-steps.mjs --port <port> --shots <scratch>
```

| What it looked like | Cause and fix |
| --- | --- |
| The sky between two locks of hair | The cap under them was dropped as buried. `whole: true` on it |
| An open mouth | A dark streak of beard right under the corner of the mouth. Move it outside the corner |
| A bright slit where the eyes should be shut | No `sinkEyes` in the rig. With it but without `shut` on the eye, there is no lash line and the face goes blank |
| A hat that hides the face from the game's camera | Tip it back past the crown, so the brim stands round the face |
| A band or cuff torn at the bend of the arm | It took weights from two bones. The middle of a limb belongs to its own bone alone |
| A coat's pattern dragged along by a lifted arm | The shell follows the arm too far down |
| A person beside their own spot in the sandbox shots, but not in the game | The rig in `glb/trainers/` is centred on its bounding box, scarf and staff included; `people.mjs` stands it on its feet |

## Budget

- **At most 30,000 triangles and about 290 KB for `<id>.rig.glb`** (Zenryu's 39k / 340 KB was the pilot; the build refuses over
  40k). A small, simple creature needs far less: 12,000 to 20,000 is plenty for a first stage. The public folder's ceiling is the
  user's call (about 250 of 320 MB on 2026-12-23, with all 216 sculpted). Spend triangles on the face and the silhouette; `tris` per surface and `seg` per sweep are the knobs, and `look.mjs` prints the count per part.
- Animation is a fifth of the file: at most about 45 joints and 13 clips.

## Mistakes already made (do not repeat them)

| What it looked like | Cause and fix |
| --- | --- |
| A bear, then a cow, instead of a dragon | A dark nose, big round nostrils, sausage brows. Tapered brows and snout, slit nostrils in a shade of the skin |
| Petals or an artichoke instead of fur | One smooth blade per lock, too wide. Clumps, narrower, curved, blue flanks |
| A dark "smile" at the back of the head | Dark lock roots showing between rows. `base` lighter there, roots tucked under the row above |
| Everything pale blue in the game | Occlusion and flanks too dark on white. `ao` around 0.4 on open skin, lighter tips |
| Gold hair went yellow-green in the game | The grade pulls pure yellow to green. Lean golds towards orange (hue 38 to 42) |
| Rings bloom white | Glow on whole surfaces. Glow only the core, on a mid-tone ramp |
| Hula hoops across the belly | Rings spinning whole turns. Rock them and keep the gap in front |
| Holes in a ring or a mouth once it moved | Culled as hidden. `occludes: false` or `whole: true` |
| Skin webs from the ribs to the elbow | The torso claimed the arm's skin. Weight by which bone's shape is nearer, not by x alone |
| Torn spikes at the elbow | A tuft weighted over two bones. Bind small tufts to one |
| Belly spilling over the belt | The part under it was wider. Keep it inside the belt's section |
| Chest corners pulled into points | Shoulder weights reaching too far in |
| The tail hidden behind the legs | Swing it out to +X, where the sprites show it |
| Half the creature gone, only glowing parts left | One NaN vertex poisons the occlusion and the cull drops the rest. `clamp()` under every fractional power |
| Threads to the horizon, the camera far off | A mark dropped on the skin by ray missed. Make the ray throw on a miss, step at most 0.4, start inside the field's box |
| A pinecone or hedgehog instead of fur | Short, wide locks, splayed out. Widest at the root, long, narrow, splay about 0.5; or a sweep grooved by `bump` with few locks on top |
| A porcupine in the game | Light tips on dark fur also catch the rim light. Keep dark fur's tips mid-tone |
| Fur like teardrops stuck on a tail | Locks on a surface that still widens are buried but for their tips. Put the hair in the sweep itself |
| Gold turns olive, cream and white blue, brown grey-green | The game's light is cool. Paint warmer and more saturated than the sprite (cream and tan well towards orange, violet towards red); judge only in the game renderer |
| Pale eyes and gems bloom white | `glow` over 0.5 on a pale ramp. Darken the ramp, 0.3 to 0.5 |
| A lamp that looks unlit after dark | An open cage with a small flame in it. Give it lit panes, as the pixel art has them: `flame` ramp 0.5 to 0.8, `glow` near 1, on a joint of their own that hides when the flame goes out (`lantern`) |
| A forearm tears the thigh when it lifts | Two limbs in one field, closer than the blend. Give the arms a field of their own |
| Toes stretched into planks in the walk | The "is this a leg" test is narrower than the stance. Test by height first |
| Saw teeth along a cape's side | Normals flipped per point. Judge the side once per sheet |
| A disc of thin sweeps is see-through | Make it one field with a height profile |
| `tris` ignored, 11k triangles for eight drums | High `colour` keeps every colour edge. Lay patterns on as strips |
| Black blotches at elbows and horns | Occlusion from shards growing there. `ao` about 0.3 and a floor under `s` |
| Sunglasses or empty sockets when it shuts its eyes | A dark patch painted on the head. See "Eyes that shut" |
| Make-up on a beast | Almond eyes, a lash line, a round iris. A small wedge of light under a heavy brow |
| Tiers of a skirt, garlic, chips instead of a mane | Rows of equal, broad blades. Scatter them: narrow, S-curved, very different lengths, some crossing; gold on the back faces too |
| A hole in a surface | The shape reaches the edge of its field's box |
| Parts left behind when it moves | Filtering `skinBy` left only slivers of weight, which the kernel drops. Normalise after filtering |
| Vertical seams in a ragged paint edge | The zigzag is not 0 where two teeth meet |
| A stitched grin on a breast | A pale band with teeth right under the beak. Lower, feathery |
| An aubergine on its back | Fat smooth smoke tongues that merge. Thin, layered, with gaps |
| A dark hole and spike ends at the back of a head | Spikes pointing straight back. Lay them down like shingles |
| Armour that looks damaged at the joints | Seams drawn on one bending skin. One closed plate per bone over a dark hose, seams on the facet edges |
| Cloth tears when a fist lifts | A resting fist needs its own arm field, a vest takes trunk weights only |
| A clown or a cartoon ape | Ball cheeks, round pupils, gappy teeth. Slanted slit eyes, a heavy brow, clenched flush teeth |
| A plate under the belt that reads as anatomy | A single cone between the legs. Use a broad band |
| A goatee instead of breath | White strands off a chin read as hair. Saturated, glowing, few, rooted inside the mouth |
| A hand puppet when the mouth opens | A wide flat upper lip over a narrower jaw. Both lips on one outline, corners inside the cheek, a throat lining that stretches between them, teeth on both (`mouthOf` in `sculpt/ravatar.mjs`); do not tip the head back as well |
| Bunches of bananas for a mane | Smooth, equally thick, equally long locks in lemon yellow. Flat S-curves of very different lengths, fine tips, some split, orange-gold with a cream edge |
| Hair that reads as a beard | Front strands meeting under the chin. Take them behind the jaw and over the shoulders |
| The knee snaps backwards mid-step | The solver took the knee's side from the swung leg. Fixed in `legIk`: the modelled bend is carried along |
| A halo jumps every loop | It turns 45 degrees a loop but its stars differ. Rock it, or turn it by its real symmetry |
| A sheet comes out black | The GPU dropped one Chrome. Shoot again, with two Chromes at most |
| A giant grin when it shuts its eyes | Two long bowl-shaped lash lines that nearly meet. Short, flat, a gap, the mouth visible below |
| A pineapple or a durian instead of down | Thick cones in even rows with brown between them. Small flat tufts on a smooth body |
| A white tube or a sausage on the head or tail | A round section and a blunt end. Flat, tapered, a sharp hooked tip, a tongue or two |
| Toasted or dirty wool | Valleys painted dark on top of the baked occlusion. One step darker at most |
| A dark hole in a curl | The curl reaches the edge of its field's box, or its warp is too strong |
| A collar like a wire hoop | A free ring. Sink the band half into the fur |
| A football | Even hexagons with thick black seams. Uneven plates, thin seams in a dark shade of the plate |
| A badger or a cow | A hard white blaze. Fade the face with `skyRamps` and two stops |
| A bosom on a suit of armour | Two round domes. One plate with a shallow keel |
| Mud instead of rock | Ramps too light and too brown. The sprite's own greys; the lava is the brightest thing |
| Flames across the eyes | Nostrils too close together. Further out and forward, the flames leaning outwards |
| Red holes in the sides of a jaw | The mouth's hollow comes out of a narrow muzzle. `jawOf` |
| Slits torn in a face | A lid thinner than the voxels. 0.9 to 1.1 deep, set into the head |
| A flower pot or a tub for a belly | A pale front with straight edges that reaches the outline. Skin colour at the lip and flanks, a wandering border, chin and belly apart |
| A bucket or a bib under a big jaw | Only the coloured chest is there, or it hangs on the planted legs. Take it to the forelegs in the skin colour, trunk weights only |
| A second little face | A short curve between two dots: nostrils, a navel among specks. Use a dot |
| A knitted jumper on a bird | A straight tube with even zigzags right round it. A deep chest, narrow hips, uneven layers in front, a plain back |
| Teeth or a beard where fur should be | Evenly spaced white locks over a darker band, or combed ones under a chin. Cut the edge into the skin; a smooth chevron |
| A pale band on a dark limb, only in the game | The rim light on a shin or knob seen edge-on. A steeper limb that tapers |
| A bow tie on a dome | Light streaks painted by angle meet at the pole. Fade them out before it |
| Limbs like a caterpillar or twisted cloth | Even rings, or diagonal bumps. A few uneven overlapping plates with spurs |
| Headphones, an eyeball, a nose ring | A glow ring round a head, a round flask with a dark stopper, pale pincers that close under the nose |
| A basin for hair | A thick front lock with lower hair behind it. The crown bulges above the lock everywhere |
| Nostrils in a lock of hair | Grooves across it. Comb them along it |
| Lightning like scraps of paper | Loose bolts at shoulders and hips. One fan from one place behind the back, thick at the root |
| A spider or a star on a back | Ropes that meet at the pole or cross. Their own start and end heights, a few level ones |
| A smooth column with a round knob, seen from behind | A neck without folds that stands straight up. Segments, an S-curve, a head with brow and jaw from every side |
| Two round lobes side by side, anywhere low or on a breast | They read as a body part whatever they are. One uneven flow, or flat pointed plates |
| Buttocks on a two-legged beast | Balls at the hips. A tail root as wide as the hips, haunches that run into the thighs |
| A nozzle or a ring at a tail | The round root or tip of a wisp pointing at the viewer. Flat, tapered, up and outwards; look from both rear sides |
| A party hat or a pointed hood | A tall pale crest seen from the front. Sweep it back, dark sides, a narrow light strip |
| Tree stumps on a back | Tall mesas with round flutes. Low and wide, a flared foot, cracked faces, uneven ledges |
| A thorn bush | Short even blades pointing outwards. Lay them along the limb, free spikes on shoulders, elbows and cuffs only |
| Straps round a ball | Wide straight seams that cross. See "Glowing seams" |
| A dark collar when the head goes up | The head's own neck stub round the throat. Keep it behind the neck |
| Grey goes ice blue or mossy, slate navy, blue on a fire type violet | The game's light. Grey fur clearly beige, slate a warm grey, that blue towards teal |
| "Assertion failed" in the build | `tris` is not a whole number, or a patch has fewer triangles than `tris` |
| A stone that vanished | `rock({ turn })` with left-handed axes is culled |
| Two creatures mixed in one sheet, or no sheet at all | Two scripts on one Chrome, or a new Chrome started while the old one was closing. One run per port, wait until the port is free |

## Finish

- Get a second pair of eyes: an agent that sees only the sprite and the sheets, asked for at most six findings, defects apart
  from taste. It caught the elbow, the cow and the blue back on Zenryu.
- `npx eslint .` here, `npx vitest run packages/render`, `pnpm audit:assets -- --bytes`. No em-dashes anywhere.
- One line per creature in `PROGRESS.md`: triangles, KB, what still differs from the art.
