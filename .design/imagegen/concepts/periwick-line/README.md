# Periwick line (2026-12-25, in the game as #188 to #190)

A sea snail that builds itself into a lighthouse, Water/Fire: Periwick -> Glowhelk (at 23) -> Beaconch (at 38). No battle form.

What the three share: a blue snail with a sand-coloured belly, a cream shell, one wide red stripe that winds up it, and a brass lamp.

- **Periwick**, 0.4 m: big eyes on stalks that look up, the lamp crooked on the tip of its shell.
- **Glowhelk**, 1.4 m: the spire has grown over its head like a shepherd's hook, with the lantern hanging from the tip.
- **Beaconch**, 3.2 m: a whole lighthouse on the shell, with a gallery and a lamp house. Barnacles, white brows and a moustache, surf
  round the foot.

Files: `<id>-front.png` and `<id>-back.png` (128 x 128, binary alpha; the copies in `assets-src/creatures/{front,back}/` are the sprite
pipeline's sources) and `periwick-line-preview.png` (all six at 5x, fronts over backs).

Drawn in code, no image model and no cost (`../../PIXEL-STYLE.md`, "Pixel art drawn in code"). To draw them again, from
`.design/imagegen/pixel-tools/draw/`:

    python periwick_line.py <out dir> [id]

It writes the front and back of one creature or of all three, about 10 seconds a sprite, and gives exactly these pixels (checked
2026-12-25). It does not write the preview. After a change, copy the sprites to `assets-src/creatures/{front,back}/` as
`<id>(front).png` and `<id>(back).png`, and run the sprite build.

Shiny: `SHINY_TUNING` periwick in `packages/content/src/data/shiny.ts`, a coral snail with a turquoise stripe and an ice-blue lamp.
