# Gampire (2026-12-25, in the game as #191)

An umbrella that is a bat, Water/Flying, a single stage, 1.1 m. No battle form.

The wings are the canopy, bright yellow with an ochre underside, and the finger bones are the ribs. The tail is the wooden handle it
stands on. A violet bat with a white shirt front, pink ears, amber eyes and two small fangs. From behind the canopy covers most of it.

Files: `gampire-front.png` and `gampire-back.png` (128 x 128, binary alpha; the copies in `assets-src/creatures/{front,back}/` are the
sprite pipeline's sources) and `gampire-preview.png` (both at 5x, front over back).

Drawn in code, no image model and no cost (`../../PIXEL-STYLE.md`, "Pixel art drawn in code"). To draw it again, from
`.design/imagegen/pixel-tools/draw/`:

    python gampire.py <out dir>

It writes the front and the back in about half a minute and gives exactly these pixels (checked 2026-12-25). It does not write the preview. After a
change, copy the two to `assets-src/creatures/{front,back}/` as `gampire(front).png` and `gampire(back).png`, and run the sprite build.

Shiny: `SHINY_TUNING` gampire in `packages/content/src/data/shiny.ts`, a cherry-red umbrella over a steel-blue bat.
