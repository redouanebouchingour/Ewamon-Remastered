# Kettle line (2026-12-25, in the game as #192 and #193)

A marmot that is a kettle, Water/Steel: Marmug -> Marmettle (at 40). No battle form.

Marmots keep a lookout who whistles when somebody comes. So does a kettle. What the two share: blue enamel with white flecks and a white
rolled rim, chipped where it was dropped; a brown marmot with a dark cap, a cream ruff, small round ears and two teeth.

- **Marmug**, 0.4 m: a pup in an enamel mug, paws over the rim, feet out underneath, its ruff like the cream on cocoa.
- **Marmettle**, 1.3 m: a round kettle on two feet, one paw on its hip (the handle), the other arm a spout, brows like an innkeeper's. The
  mug it was small in is on its head, upside down: that is its lid.

Files: `<id>-front.png` and `<id>-back.png` (128 x 128, binary alpha; the copies in `assets-src/creatures/{front,back}/` are the sprite
pipeline's sources) and `marmug-line-preview.png` (all four at 5x, fronts over backs).

Drawn in code, no image model and no cost (`../../PIXEL-STYLE.md`, "Pixel art drawn in code"). To draw them again, from
`.design/imagegen/pixel-tools/draw/`:

    python marmug_line.py <out dir> [id]

It writes the front and back of one creature or of both in a few seconds, always the same pixels. The two teeth are too small for a shape: they are
set by hand (`TEETH`), on the front only. It does not write the preview. After a change, copy the sprites to
`assets-src/creatures/{front,back}/` as `<id>(front).png` and `<id>(back).png`, and run the sprite build.

Shiny: `SHINY_TUNING` marmug in `packages/content/src/data/shiny.ts`, a copper kettle round a blue marmot.
