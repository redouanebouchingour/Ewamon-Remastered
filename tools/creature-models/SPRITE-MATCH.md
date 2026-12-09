# Sprite-match: the per-agent brief

The brief every agent in the sprite-match wave follows (state and queue: `PROGRESS.md`). You get one creature or one
family. For each id: make the 3D model match its sprite in a game stance, rebuild it, re-rig it so the rig follows the
new mesh, check the rig in the sandbox, report. Every command runs from `tools/creature-models/` unless it says
otherwise.

## Game stance first (2026-12-09)

The user's rule: the model takes the sprite's LOOK, not its POSE. A 1:1 copy of the drawing does not stand, walk or
fight right in the game (Starwhim built side-on is "always viewed sideways"). Every model faces -Y with its body along
Y, the head looks straight ahead with both eyes, the rest pose is roughly symmetric, and drawn actions are left to the
clips. `MODELLING.md` "Stance" has the full rule and the few drawn features that stay. `node src/stance.mjs <id>` is
the check: the face looks out of the straight front view, and the top-down view shows the body running up and down.
This outranks the IoU.

## The bar

Flowbot, Joeyjab, Malice, Glowtent and Toxiveil look almost identical to their sprites; every other model must get
there. Face first: eye count, size, colour, placement and expression (a far eye drawn in the art is a real eye, not a
wink line), head shape, mouth and teeth, ears, horns, markings. Then the silhouette, proportions and pose, colours in
the right places, signature parts, and the back. The pose is the game stance above, not the drawing's. Known pitfalls: spike cones on fur read as a blowfish (use soft lobes
and pillow tails); stacked spheres read as beads or a pile of balls (use `lathe()` / `prism()` / `plate()` outlines off
the sheet); smooth tubes read as sausages; inverted colours (the base colour and the accent swapped) are a big miss.

## Steps per creature

1. Read `MODELLING.md` (the scad method: measure sheet, sheet-to-scad mapping, helpers, the loop) and the
   "Checking the result" and "Checklist" parts of `ANIMATING.md` (the rig). Read the current `scad/<id>.scad`,
   `rigs/<id>.mjs` and `previews/<id>.png` (repo root): keep what is right, replace what is not.
2. `export OPENSCAD="$PWD/.cache/openscad/openscad.com"`, then `node src/measure.mjs <id> --trace`, look at
   `.cache/ref/<id>.png` and `.cache/measure/<id>.png`.
3. Edit `scad/<id>.scad`; `node src/build.mjs <id>`; Read `previews/<id>.png`; `node src/compare.mjs <id>`. Two or
   three passes, stop when it reads as the drawing (front IoU 0.75+ as a guide, lower for side-on art, your eyes
   decide). Under 25k triangles. Then `node src/stance.mjs <id>` and Read `previews/<id>.stance.png`: fix the stance
   before rigging.
4. `node src/build.mjs --frames <id>`, then update `rigs/<id>.mjs` so its `assign` rules, joint pivots and `eyeKit` /
   `extras` follow the new scad, and `node src/rig.mjs <id>`. `warn ... went from A to B triangles` after a remodel is
   expected; read it as a hint to check that joint. Seams left rigid are fine where the part is armour or a hat.
5. Check the rig: `RIG_PARTS=1 node src/rig.mjs <id>`, then one four-side view (below), Read it: every part coloured
   as the joint it belongs to, no ear on the head colour, no arm in the body, eyes on the head. Fix and repeat. Then
   `node src/rig.mjs <id>` again WITHOUT `RIG_PARTS` (the parts colouring must never stay in the shipped rig.glb), and
   one idle view to see the colours and the face are back.
6. Forms (`_majin`, `_tenjin`, `_rage`) come after the base: copy what carries over, change what the form's art
   changes. If a form's rig imports the base rig, re-rig both.

## The sandbox check (headless Chrome over CDP)

A shared no-HMR sandbox already runs on port 5192 (`EWA_SANDBOX_NO_HMR=1`); do not start another one, and reload the
page after a rebuild. Start your own headless Chrome on the CDP port you were given, with its own profile dir in your
scratch folder:

```bash
"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --remote-debugging-port=<cdp> \
  --enable-unsafe-webgpu --enable-gpu --ignore-gpu-blocklist --window-size=1440,900 \
  --user-data-dir=<scratch>/chrome-<cdp> about:blank &
# four sides (writes <out>_0..3.jpg), then one tile:
SPECIES=<id> OUT=<scratch>/<id> PORT=5192 node ../../scripts/cdp.mjs src/check/views-steps.mjs --port <cdp>
node src/check/tile.mjs <scratch>/<id>_parts.jpg 300 <scratch>/<id>_0.jpg <scratch>/<id>_1.jpg <scratch>/<id>_2.jpg <scratch>/<id>_3.jpg
```

Close your Chrome when you are done (CDP `Browser.close`, or kill that process only). No videos, no contact sheets,
no showcase renders: one RIG_PARTS four-side view and one idle view per creature (the user wants speed).

## Rules

- Touch only, for your ids: `scad/<id>.scad`, `rigs/<id>.mjs`, and what the build and rig write themselves (`glb/`,
  `packages/client/public/creature-models/<id>.rig.glb`, `frames.json`, `index.json`, `rig-parts.json`, previews).
  Never edit `lib.scad`, `src/`, `rigs/lib/`, the render package or another creature's files. If a shared file seems
  to need a change, say so in your report instead.
- No git at all: no add, commit, stash, checkout or restore. The coordinating session commits.
- Do not message other sessions. Do not start dev servers. Do not download anything.
- Never write an em-dash (the long dash, U+2014) anywhere: scad comments, rig files, the report. Use a comma, colon
  or full stop.
- Leave every creature buildable and rigged; never leave a half-written scad or a rig built with `RIG_PARTS=1`.

## Report (short, per id)

`<id>`: triangles, front / back IoU, the stance (what you turned forward or straightened), rig result (joints, warnings that remain and why they are fine), one honest line
on what still differs from the art, and the files you changed.
