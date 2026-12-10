# Body, Mind and Soul: the legendary trio (2026-12-10)

Titanox (Fighting/Cosmic, Body), Vespera (Psychic/Cosmic, Mind), Necrion (Ghost/Cosmic, Soul): the game's official
legendary trio, in place of the legacy Galaxion, Voltaura and Glacinid. In the game since 2026-12-10; their battle
sprites are 24-page idle loops rigged from these cuts (`../../PIXEL-STYLE.md`, "Animated pixel sprites at their own grid").
Story: `.design/story-bible.md` §2.10. Numbers, moves and statics: `packages/content/IMPLEMENTATION-NOTES.md`.

The art is the user's own: one 3 x 2 sheet, fronts on top, backs below, on white, 2000 x 1332 lossy WebP. The raw
sheet and the cut script are in `assets-src/imagegen/body-mind-soul/` (gitignored). It supersedes the earlier
concept in `../measures-trio/`.

## The designs

One holding, answered three ways. All three have a diamond core in the chest (red, violet, cyan), dark armour with
gold trim, and gold rings:

- **Titanox**: a hunched titan of bare red muscle with cream tendons, a black horned helm, spiked pauldrons each with
  a red eye. Its rings are shackles it broke and still wears.
- **Vespera**: a slender violet fox-cat with a gold eye sigil on the brow, steering four detached gauntleted hands
  through four gold halos. It never touches what it moves.
- **Necrion**: a cyan flame spirit in a crowned mask, an open ribcage around its core, a wisp tail. It is still
  chained to its four rings.

## How the sprites were cut

The sheet is drawn on one art grid of 3.333 px (600 x 400 art pixels) in all six cells.

```
python -I cut_trio.py sheet.webp <out> 3.333
```

1. The background is the near-white pixels connected to the sheet border (a flood), so light pixels inside a
   creature stay. Large enclosed white pockets (between Necrion's flames and arms) are background too; small ones
   are highlights and stay.
2. Each sprite is sampled one pixel per art pixel by majority colour. The grid size must be given: left to itself the
   search picks 5.00 px on some sprites (one and a half times the real grid).
3. The white-blended rim is repainted: an opaque edge pixel much lighter than its darkest opaque neighbour takes
   that colour.
4. Native size is kept (Titanox 172 x 153, Vespera 164 x 164, Necrion 175 x 174 for the fronts), bottom-centred on a
   184 canvas, then enlarged 5x nearest-neighbour to 920 for `assets-src/creatures/{front,back}/`.

The PNGs here are the 184 px art; `body-mind-soul-preview.png` shows all six.
