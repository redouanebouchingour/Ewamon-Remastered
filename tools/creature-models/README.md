# @ewa/creature-models

Hand-written OpenSCAD models of every creature, one `scad/<id>.scad` per sprite id in
`packages/client/public/creatures/creatures.manifest.json` (species plus their `_majin`, `_tenjin`, `_rage` and relic
forms), built into GLBs the client can load:

- `packages/client/public/creature-models/<id>.glb`: one mesh, vertex colours (`COLOR_0`), 1 m tall, feet on y = 0,
  centred in x / z, facing +Z, `KHR_mesh_quantization` + `EXT_meshopt_compression` (the loader's `MeshoptDecoder`
  reads it, like the character GLBs). Scale by the species' `sizeScale` at runtime.
- `packages/client/public/creature-models/index.json`: every built model with its byte size.
- `previews/<id>.png` (repo root): sprite | model from the front | model from the back.

## Commands (from this directory)

```bash
node src/ref.mjs <id …>      # cut the front + back art out of the atlases into .cache/ref/<id>.png (+ _front, _back)
node src/build.mjs <id …>    # scad -> 3mf -> glb + previews/<id>.png
node src/build.mjs --all     # every scad/*.scad
node src/build.mjs --index   # rewrite index.json only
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
   - Floating parts are fine (flames, orbs, halos) but keep them close to the body.
   - Budget: aim for under 25k triangles (the build refuses over 40k). No `minkowski()`; keep `$fn` modest.
3. `node src/build.mjs <id>` and look at `previews/<id>.png`. Fix what does not read like the sprite (proportions,
   colours, a hidden face, missing features, the back) and rebuild. Two or three passes is normal.
4. Forms (`<id>_majin`, `_tenjin`, `_rage`, ravatar's relics) start as a copy of the base model and change what the
   form's art changes.
