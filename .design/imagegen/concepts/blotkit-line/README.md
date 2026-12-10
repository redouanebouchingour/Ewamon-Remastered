# Blotkit line (concept, 2026-12-09)

Ink-brush weasels, Dark/Psychic: Blotkit -> Sumistoat -> Calligrave, plus Majin Calligrave. Not in the game yet.

Made as one 4x2 sheet (fronts on top, backs below) with Nano Banana Pro in Gemini, one roll, prompt in
`sheet.prompt.txt`. Attached, in order: `assets-src/imagegen/refs/nebucloak-front-ref.png`,
`nebucloak-back-ref.png`, `.design/imagegen/refs/majin-tenjin/example_hollowmane_front.png`,
`example_hollowmane_rage_front.png`. The raw sheets are in `assets-src/imagegen/blotkit-line/` (gitignored).

- `sheet-v1.webp`: first roll. Majin Calligrave lost the line's look (wolf or dragon head, no cream belly, generic
  spikes for tails, a side view for its back).
- `sheet-v2.webp` (the sprites here): the same chat with v1 attached, asking to redraw only the Majin column with
  Calligrave's weasel head, brow plate, cream belly, three brush tails, a cracked ring seal and Calligrave's rear
  angle. Gemini re-rendered the whole sheet rather than editing one column: the other six moved 0.3 to 1.4 % in
  silhouette and about 10 % of their pixels shifted slightly in colour, so all eight come from v2.

The sheet came back 2000x1125 as lossy WebP, drawn on one clean grid of 3.906 px (a 512x288 art grid) in all eight
cells. `snap.py` cannot read it (it searches 6 to 13 px blocks, for single 1024 sprites), so the sprites were cut with
two scratch scripts kept next to the sheet:

1. `snap_sheet_fine.py <sheet> 4 2 <names.txt> <out>`: per cell, key magenta, find that sprite's own grid (3 to 6 px;
   the 7.82 px double ties with the real one, so the range must stop below it), sample one pixel per art pixel by
   majority colour, bottom-centre on 128x128. Native size is kept, so the stages stay relative: Blotkit 70x55,
   Sumistoat 77x91, Calligrave 108x114, Majin 109x114.
2. `defringe.py <in> <out>`: the WebP blended magenta into about half the outline pixels (around (120, 10, 125)).
   Each such edge pixel takes the darkest real colour within 2 px (so it follows the local outline: indigo body,
   brown scroll, maroon Majin); mostly-magenta ones are dropped. One sprite-wide outline colour went wrong on
   Calligrave's back, where the most common dark edge colour was the scroll's brown.
