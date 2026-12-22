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
5. **Look at every clip.** Arms up, mouth open, bowed head and deep crouch show what the rest pose hides.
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

## Rig

- Export the pivots (`J`, tail points and so on) from the sculpt and import them in `rigs/<id>.mjs`: they cannot drift apart. A
  sculpted rig has no `assign` and no `extras`: only `joints` and `clips`.
- `rigs/lib/pose.mjs`: `planted(LEG)` for feet that stay put (knees by IK), `armPoser(J, poses)` for arms through named poses,
  `eyeSlits`. `rigs/lib/limbs.mjs`: `legIk`, `aimArm`. The body-plan templates (`biped`, `quadruped`, `serpent`, `floater`, …) still work: pass
  joint names and layer with `merge`.
- All the contract's clips (`idle walk windup lunge hurt recoil faint celebrate enter exit`), `idle_look`, and one or two fidgets that
  show who this creature is. Battle clip lengths are fixed (ANIMATING.md).
- Move what hangs: hair, cloth, tail, wings, chains each get joints and follow through.
- Anything orbiting the body must not cross the face. Let it swirl to and fro rather than run round.
- **The game looks down from 30 degrees.** A bowed head shows only its crown: bow with the chest and keep the head nearly level.
  Hats, crests and brows hide the face: tip them back (`look.mjs --views 0:30`). Emblems sit low, under a raised head.
- What hangs from the chest (scarf, mane, wings, halo) follows its bow: turn it back by about as much as the body leans.
- A clip that lowers the root lowers the tail and coils too: lift the first links in `hurt`, `faint`, `enter`. Lift a raised tail with
  its first two links only. Nothing may hang below the soles at rest: the frame stands the creature on its lowest point.
- Digitigrade feet: raise the ankle by how far the toes swing down. Always shoot the walk **from the side**.
- Weapons: `aimArm` turns a fist the shortest way, so say where the blade points and let the wrist make up the difference.
- **The floor:** `node src/check/ground.mjs <id>` finds hands, swords and tails that dip under it; the sheets cannot show it. Solid parts
  at most 1.5 deep. In a deep bow point the arms forward and slightly up in the chest's frame; `clear` in `rigs/acier.mjs` turns a
  wrist just enough for a blade. It names only the lowest part: a drip can hide a hand. Loose props hang off `root`: give back in
  `faint` what the root sinks.
- Knuckle-walkers: plant the fists with `legIk` through the chest's transform (`fists` in `rigs/thundrum.mjs`). Tails run along +Y: `rx > 0` lifts.
- Pivots are static: anything set inside `build()` is undefined for the rig, and a failed rig step leaves the old GLB: read the output.
- Flames on a hand need an `upright` joint that undoes the turns above it. Hovering creatures need no IK: export `GROUND`.
- Before replacing a `rigs/<id>.mjs`, check who imports it (`grep -rn "'./<id>.mjs'" rigs`): a form's rig may reuse it. Move what the
  other still needs into its own file first and re-rig it; its GLB must come out byte-identical.

## Budget

- **At most 30,000 triangles and about 290 KB for `<id>.rig.glb`** (Zenryu's 39k / 340 KB was the pilot; the build refuses over
  40k). A small, simple creature needs far less: 12,000 to 20,000 is plenty for a first stage. The public folder's ceiling is the
  user's call (247 of 320 MB on 2026-12-22, before the last 171). Spend triangles on the face and the silhouette; `tris` per surface and `seg` per sweep are the knobs, and `look.mjs` prints the count per part.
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
| Gold turns olive, cream and white blue, brown grey-green | The game's light is cool. Paint warmer and more saturated than the sprite; judge only in the game renderer |
| Pale eyes and gems bloom white | `glow` over 0.5 on a pale ramp. Darken the ramp, 0.3 to 0.5 |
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

## Finish

- Get a second pair of eyes: an agent that sees only the sprite and the sheets, asked for at most six findings, defects apart
  from taste. It caught the elbow, the cow and the blue back on Zenryu.
- `npx eslint .` here, `npx vitest run packages/render`, `pnpm audit:assets -- --bytes`. No em-dashes anywhere.
- One line per creature in `PROGRESS.md`: triangles, KB, what still differs from the art.
