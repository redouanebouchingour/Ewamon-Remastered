# Ewamon pixel-art sprites with gpt-image

How to make new Ewamon battle sprites (front and back) in the style the user chose on 2026-10-26, with the
gpt-image-2 API. All 14 type-gap lines (34 species) exist as concept sprites in `concepts/<key>-line/`: front and back,
each 128x128, the prompt behind each and a `<key>-line-preview.png`. The Puffinch line was made by hand first; the
other 13 by `pixel-tools/batch.py` from `concepts/lines.json`. Only Roobrawler's back is missing (see Moderation).
The concept writeups are in `../type-gap-concepts.pdf`.

## The look

The reference is **Nebucloak** (`assets-src/creatures/{front,back}/nebucloak(...).png`): real low-resolution pixel art,
not a detailed illustration made to look pixel-ish.

- Big, crisp square pixels: the creature is drawn on a grid of roughly 80 to 120 art pixels.
- A thick dark outline around the whole silhouette.
- Flat cel shading: 2 or 3 tones per colour, hard edges between them.
- Big simple shapes, a readable silhouette, large expressive eyes.
- No fine feather or fur texture, no gradients, no soft shading, no anti-aliasing, no blur.
- Final sprites are 128x128 with a transparent background, the creature bottom-centred.
- Front: 3/4 view facing slightly left. Back: 3/4 rear view, facing away toward the upper right.

What the user rejected: smooth, detailed illustrations (the first round of the Puffinch line), and pixelating those
afterwards by shrinking them. Shrinking a smooth image gives soft, busy sprites; the pixel style has to come from the
prompt.

## Workflow

Tools are in `pixel-tools/`. The key lives in `~/.env` as `OPENAI_API_KEY` (never in the repo or the chat).

1. **Style reference.** `python pixel-tools/refs.py nebucloak refs` writes Nebucloak's front and back on flat magenta,
   enlarged 4x nearest-neighbour, so the model sees big square pixels on the background it has to use.
2. **Fronts first.** `python pixel-tools/gen.py <prompt.txt> <out.png> refs/nebucloak-front-ref.png`, one creature per
   call, using the front template below. Describe each stage's look in the text so the family stays consistent;
   do not pass an earlier stage's image as a reference (see Moderation).
3. **Backs from fronts.** For each species, pass its own front (resized to 512, nearest) and Nebucloak's back as
   references with the back template. The front fixes the design; Nebucloak's back fixes the framing.
4. **Snap to 128.** `python pixel-tools/snap.py <in.png> <out.png>` measures the art-pixel grid and samples one output
   pixel per art pixel by majority colour, so the drawn pixels survive. When gpt-image mixes pixel sizes (Galeforth),
   it falls back to majority colour per cell at a size that fits 122 px. It never blends colours.
5. **Review** front and back together at 3x or 4x nearest before anything goes into `assets-src/creatures/`.

For many lines at once, `python pixel-tools/batch.py --quality low --cap <dollars>` does steps 2 to 4 for every line in
`concepts/lines.json`, line by line (front, then back), logs the estimated cost of every call and stops at the cap. It
is resumable, skips blocked sprites and prints them as `BLOCKED`. Raw images, refs and the log live in
`assets-src/imagegen/` (gitignored); run `python pixel-tools/refs.py nebucloak assets-src/imagegen/refs` first.

**Use `--quality low`.** For this blocky style, low looks as good as medium after snapping and costs about a quarter:
196 output tokens instead of 1,756. Medium only made sense for the smooth first round.

## Prompt templates

Front (reference image 1 = Nebucloak's front):

```
Image 1 is a battle sprite from an indie creature-collecting RPG called Ewamon. Draw ONE new original creature in
exactly the same pixel art style as image 1, but do not copy its design.

Pixel art style (most important): a true low-resolution pixel art sprite drawn on a grid of about 100 by 100 pixels,
then enlarged with nearest-neighbour scaling so every art pixel is a big, crisp square block, exactly like image 1.
Thick dark outline around the whole silhouette. Flat cel shading with only 2 or 3 tones per colour, hard edges between
tones. Big simple shapes, a clean readable silhouette, large expressive eyes. No fine feather texture, no gradients,
no soft airbrush shading, no anti-aliasing, no blur, no painterly detail.

Creature: <name>, a <types> <animal>, the <first / middle / final> stage of its line. <body shape, colours by area,
the 2 or 3 signature features, expression>. <for a later stage: one sentence describing the earlier stages' shared
features, so the family reads as one line>

Pose and framing: front battle sprite, 3/4 view facing slightly to the left, full body, centered, with empty space
around it, the same scale as image 1.

Colours: <3 to 5 named hex colours>, dark outline #2a2d3c.

Background: perfectly flat solid magenta #ff00ff, the same as image 1, no shadow, no scenery. No magenta or pink on
the creature. No text, no border, no watermark, only one creature.
```

Back (image 1 = this species' front, image 2 = Nebucloak's back): see `concepts/puffinch-line/*-back.prompt.txt`. It
asks for the same creature from behind in a 3/4 rear view facing the upper right, framed like image 2, lists what shows
from behind (crest, wing bands, scarf, tail tips), and repeats the pixel rules and the magenta background.

Tips that worked:

- Name 2 or 3 signature features per stage and carry them through the line (Puffinch line: cream and tan colours, a
  head feather, two ribbon tail strands with rust-red tips, a red neck piece that grows from ruff to scarf).
- For a large final stage, ask for wings or limbs held close to the body ("half open, not fully spread") so the body
  and face stay big at 128 px. Spread wings shrink the face to a few pixels.
- Give the first stage less detail than the last; size difference reads as evolution (Puffinch snaps to about 78 px,
  Galeforth fills 122). Low-quality images rarely keep one clean pixel grid, so `snap.py` mostly fits them to 122 px;
  the in-game size then comes from the species' `sizeScale`, not from the sprite canvas.
- Dark creatures (Corvlet, Ravenmourne) have near-black outlines on near-black bodies and read darker on the dark
  review background than they will on a lit battle stage.

## Moderation

OpenAI's output check (`moderation_blocked`, category "other") blocked the middle stage five times: a young finch
with a bandana, with and without reference images, with `moderation: "low"`, and with a goggles redesign. Puffinch and
Galeforth always passed. The likely trigger is a result too close to a well-known franchise's bird sprites. What
fixed it was a different concept, not different wording: Gustling as an egg-shaped bird with its wings wrapped around
it like a cloak, a feather ruff and a question-mark crest. Passing the smooth Puffinch image as a reference also got
blocked, which is why later stages are described in text instead.

The batch run hit the same check on 6 of 62 sprites:

- Lumistar's front (a bigger star with a planet ring) passed once reworked into a star child with a night-sky cape.
- Mesadrake's front (an upright desert dragon) passed once reworked into a low four-legged lizard with mesa plateaus.
- Petraptor's and Joeyjab's backs passed on a retry with `--short-back` (shorter text, front as the only reference).
- Roobrawler's back failed four times: the batch prompt, `--short-back`, a hand-written prompt without the joey in
  its pouch, and text-only generation with `moderation: "low"`. The front itself passed. It needs a design change
  (for example wrapped fists instead of boxing gloves) or a hand-drawn back.

If a design is blocked twice, change its silhouette or concept rather than retrying the same prompt. Blocked calls
are normally not billed.

## Cost

A 1024x1024 image returns 196 output image tokens at low quality and 1,756 at medium. Every reference image adds
about 1,024 input image tokens (a 768x512 one about 704). At gpt-image-1's published rates that is roughly $0.02 (front)
to $0.03 (back, two references) per low image and $0.08 to $0.10 per medium one; the OpenAI usage page has the exact
figure. By that estimate the Puffinch line (medium, plus 4 rejected smooth images) cost about $0.83 and the other 13
lines (59 sprites at low, including retries) about $1.50, so about $2.33 in all.

## Before a sprite ships

These are concept sprites. Shipping one still follows the species checklist (`.design/additions/species.js`, the
sprite pipeline, roster coverage spawn tables, shiny tuning) and the creature atlas byte ceiling, which has very
little room left.

## Item sprites

Item art (2026-10-27) is made on sheets, not one call per item: `items/sheet-{a,b}.prompt.txt` each ask for a 7x4 grid
of icons at 1536x1024, medium quality, with four orbs on magenta (`assets-src/imagegen/refs/orbs-ref.png`, the ported
orb sprites enlarged 2x nearest) as the style reference. One sheet cost 1,201 to 1,237 input and 1,372 output tokens,
about $0.06; both sheets drew every icon in its cell on the first try.

1. `python pixel-tools/gen.py --size=1536x1024 --quality=medium items/sheet-a.prompt.txt <sheet.png> <orbs-ref.png>`
2. `python pixel-tools/slice_sheet.py <sheet.png> 7 4 items/sheet-a.names.txt assets-src/imagegen/items/png` cuts it
   into 128x128 sprites named by item id slug (`-` in the names file skips a cell). It keys only the sheet's own
   magenta, so violet and lilac items keep their colour, and keeps one scale per sheet so sizes stay relative.
3. `python pixel-tools/export_items.py assets-src/imagegen/items/png packages/client/public/items packages/client/src/ui/tokens.json`
   writes lossless WebP, and tints the blank TM and HM discs into `tm_<type>` / `hm_<type>` for every type colour.

The client maps an id to its file in `itemSpriteUrl` (`packages/client/src/data/content.ts`); `item-sprites.test.ts`
fails when an item content knows has no file. A new item needs a cell on a new sheet; a new TM or HM needs nothing.

## Sheets from Nano Banana 3

The thunder-drum oni line (Dondon, Thundrum, Raikoni and Raikoni's Majin form, 2026-12-09) came from one Nano Banana 3
call in the Gemini app: a 4 x 2 sheet, fronts on top and backs underneath, with Nebucloak's front and back and
Hollowmane before and after its Majin form as references. Prompt and sprites: `concepts/raikoni-line/`. One sheet
keeps palette, scale and design the same across a line, which separate calls struggled with.

- **Use the Gemini Library download**, not a copy from the chat: it is a 2720 x 1530 JPEG (a 480 x 270 art grid at
  5.667 px), the chat copy a 2000 x 1125 recompressed WebP with twice the fringe.
- `python pixel-tools/snap_sheet.py <sheet> 4 2 <names.txt> <out> 5.5 5.85` finds one grid for the whole sheet (the
  art pixel is finer than `snap.py`'s 6 to 13 px search), samples each art pixel by majority colour, and cuts the
  sprites by connected piece. Sprites keep their own art size, so the stage sizes stay relative; Raikoni and its form
  (127 to 129 art px tall) sit on a 136 x 136 canvas instead of 128.
- `python pixel-tools/clean_fringe.py <out> <name>=30,26,58 ...` repaints the magenta-tinted outline rim in one
  outline colour and the thin sparks, which JPEG had turned pink, in yellow.

## Pixel art drawn in code

The lighthouse line (Periwick, Glowhelk, Beaconch), Gampire and the kettle line (Marmug, Marmettle) (2026-12-25) were drawn without an image model: the key had expired. A creature is
a list of simple solid shapes, looked at on its own 128 px art grid. The tools are in `pixel-tools/draw/`; the header comments of
`cel.py` (the drawing), `periwick_line.py`, `gampire.py` and `marmug_line.py` (the creatures) say how to write one.

    python periwick_line.py <out dir> [id ...]      # from pixel-tools/draw; needs numpy and Pillow
    python gampire.py <out dir>
    python marmug_line.py <out dir> [id]

**What `cel.py` does:**

- A `Part` is a shape (`ell`, `cone`, `cyl`, a swept `Tube`, joined with `union`, cut with `cut`) and a `paint` that says which colour
  a point has. Z is up and the creature faces -Y, the frame of the model tools.
- Every art pixel takes one flat tone: the one most of its samples hit. Nothing is blended and no smooth picture is made smaller.
- Every colour has a line shade and three hard tones, chosen by one light from the upper left; a hollow between parts is a tone darker.
- A one-pixel line in the darkest shade runs where one part passes in front of another. Parts with the same `line` name have none
  between them (head, foot and eye stalks are one skin). One dark outline runs round the whole silhouette.
- Flames and lamps (`lit`) choose their own tone and take no shade. `stamp` sets pixels by hand at a point of the body.
- The back is the same shapes turned 180 degrees, so stripe, lamp and colours cannot differ between front and back.

**When to use it:** there is no key or no budget, and the creature is built of clear solid shapes: shells, armour, machines, towers,
round bodies. Fur, feathers, loose cloth and thin folded limbs are better drawn by a model.

**What it costs:** about 10 seconds a sprite and no money; drawing it again gives the same pixels. The work is in the shapes: look at front and
back at 4x after every change, and at the whole line side by side. `px` (art pixels per unit) sets the size, and the script stops when a sprite
is over 126 px. The silhouette and the eyes decide whether it reads at 128 px, so do those first.

In the encoding test these sprites come out cleaner than the pixel art from sheets (whole-cell edge share 0.01, where Joeyjab has 0.5).

## Animated sprites (legendaries and mythicals)

Kelvyre (2026-11-06) is the first pixel sprite animated this way; scripts in `pixel-tools/anim/`, prompts in
`concepts/kelvyre/anim/`, raw sheets and GIF previews in `assets-src/imagegen/kelvyre-anim/` (gitignored).

**Why a GIF straight from ChatGPT looks bad.** It redraws the whole creature every frame: on Kelvyre 79 % of the body
pixels changed between frames (our legendaries: 23 to 48 %, on the moving parts), the feet drifted 5 px, the design
drifted (neck ring and elbow flame gone) and it ran 12 frames at 180 ms. The body "boils" instead of moving. Even
gpt-image-2 edits of our own sprite recolour almost every body pixel, so raw AI frames are never used as they are.

**The hybrid.** The body is always the original 128 sprite's pixels; the AI only supplies what is hard to animate by
hand (fire, sparkles).

1. `base_sheet.py`: the sprite 8 times on a 1536x1024 magenta sheet (4 by 2, 3x nearest).
2. gpt-image-2 edits that sheet (`gen.py --size=1536x1024 --quality=medium <prompt> <out> <base-sheet>`), twice per
   side: a calm flicker loop and a flare loop (bigger flames). The prompt says the body must not change; only the
   flames, plus a frost sparkle in a few frames.
3. `slice_frames.py`: each cell pre-aligned by its lower-body box, registered (scale and offset) on the legs, and
   sampled back onto the sprite's own art grid on a canvas with 32 rows of headroom.
4. `compose_idle.py ... --rest`: rest-pose frames. In fixed flame zones the AI frame's flame pixels replace the
   sprite's, palette-locked to the sprite's own flame colours; body pixels always come from the sprite. 48 frames at
   100 ms: calm, flare, calm, calm, flare, calm, 8 frames each, the flares peaking on the two breaths, ordered small to
   peak to small by flame area.
5. `rig_idle.py`: the body motion, on a 2D bone rig (bones as segments in the sprite's coordinates, each limited to a
   box; per side in `RIGS`). Weights diffuse only through the sprite's own pixels and only between a bone and its
   parent or children, so parts that merely touch slide past each other (`DEPTH` decides which is in front). Legs are
   two-bone IK chains over planted feet; the tail is a four-bone chain carrying a travelling wave. The frame is
   upscaled 8x with EPX and splatted forward; each pixel takes the majority colour of the front-most part landing on
   it, and one- or two-pixel cracks at stretched joints are filled. The motion lives in `pose()`.
6. `write_webp.py`: lossless animated WebP sources into `assets-src/creatures/{front,back}/` (the stills move to
   `assets-src/imagegen/kelvyre-anim/stills/`), plus the page closest to the still for `frame-select.json`; then
   `pnpm --filter @ewa/sprite-pipeline run build` and `dex-anim <id>`. Since 2026-12-22 the game draws only that one page:
   a loop is for the animated dex picture (the moving 2D flipbooks retired, SPEC §40.1.8).

**How much motion.** The user rejected a version where only the flames and a 2 px breath moved ("the body is very
stiff"). Measure it: the share of the silhouette that differs between the two most different frames was 17 % for that
version and 24 to 38 % for the legendaries (Voltaura 38, Noxmyth 32, Raikitsune 29, Zenryu 24). The rig version is
43 %: knees bend 2 px, the torso sways about 3 degrees, the head lags behind it, the fire arm pumps (shoulder 7 and
elbow 11 degrees), the ice arm swings, and the tail tip travels about 10 px.

Limits from the sprite pipeline: every page must fit the 1024² cell under the static frame's transform, which leaves
Kelvyre 8 sprite rows above its head; `compose_idle.py` squashes taller flames down to that (`TOP_LIMIT`). Pixel art
upscaled into 512² anim cells costs about 40 KB a page at q80 / q80: Kelvyre's 96 pages are 3.84 MB, which needed the
anim ceiling raised from 25 to 29 MiB (the user's call).

Cost: four medium 1536x1024 edits with one reference (about 2,000 input and 1,372 output image tokens each), about
$0.30 for both sides at gpt-image-1's published rates; everything after the four calls runs locally. Per-call usage and
the exact commands: `concepts/kelvyre/anim/README.md`.

## Animated painted sprites (the Majin and Tenjin forms)

The 16 Majin / Tenjin forms (2026-11-06) are 1024² painted sprites with chunky pixels, animated with
`pixel-tools/anim/rig_forms.py` and the bone lists in `pixel-tools/anim/form_rigs.py`. No AI step and no API cost: the
motion is the rig alone. 24 frames at 125 ms (a 3 s loop, like most legendaries), the user's choice over 48 frames, with
the anim ceiling raised to 72 MiB (64 MiB would have dropped every flipbook to q75 / q75; the forms cost about 45 MB at
q80 / q80, not the 33 MB estimated beforehand).

    python .design/imagegen/pixel-tools/anim/rig_forms.py <id> <front|back> <out.webp> [--labels <png>] [--preview <gif>]

**Rig template.** Legs, feet or a pedestal are one fixed `ground` bone, and the `body` bobs and sways over it (the
hips squash). Floaters (Abysspark, Glimmereen, Hyoryu, Necrogeist) have a `float` body and no ground. Every other bone
has a role with its own motion: head (lags the body), arm (a weapon or shield is part of its arm), wing (flaps; upper
and lower wings on one side flap together), fin, tail (a chain with a travelling wave), antenna, cape. A bone owns the
pixels nearest its segment inside its box, so placing the boxes is most of the work: check `--labels` before
rendering.

**What made it clean** (each fix took one class of artefacts away; `holes.py`-style counts of enclosed transparent
pixels per frame against the still were the test):

- Frame 0 is the rest pose exactly (every motion minus its value at t = 0), so the still is page 0,
  `frame-select.json` stays 0 and no static atlas changes. The script asserts it.
- Blend weights by distance (a ~80 px zone around the boundary between two bones), between a bone and its parent,
  children and siblings, then smoothed. Diffusion through the pixels gave ~15 px zones, too narrow: a moving part
  stretched 2 to 10x and tore. Cutting weights at box edges or between unrelated bones cracked the sprite along
  straight lines; letting distant touching parts slide opened holes, because a flat sprite has nothing painted behind
  a part.
- 4x4 sub-pixels per pixel, splatted forward; a part must cover a quarter of a pixel to count as in front, and every
  bone has its own depth. Fewer sub-pixels or a looser front rule left moire stripes where layers interleaved.
- Hairline tears left in stretched areas are filled from their neighbours, except the still's own gaps, which are
  skinned along with the frame and stay open.
- Keep relative movement modest where big parts meet: a 9 degree flap at 300 px is ~50 px, so Solpyre's wings and
  plume run at 60 to 70 %.

Measured motion (silhouette change between the two most different frames): 19 % (Lawlander) to 47 % (Acier), most
between 25 and 39 %. Render time is about 2 minutes per side.

## Animated pixel sprites at their own grid (the legendary trio)

The legendary trio of Body, Mind and Soul (2026-12-10) are cut pixel art (a 184 px canvas, shipped enlarged 5x), each
side animated with `pixel-tools/anim/rig_pixel.py` and the bone lists in `pixel-tools/anim/pixel_rigs.py`. The same idea
as `rig_forms.py` (no AI, no API cost, 24 frames at 125 ms, frame 0 the still, so the static atlases stay
byte-identical), but it works on the art's own pixel grid, so every output pixel is still one art pixel:

    python .design/imagegen/pixel-tools/anim/rig_pixel.py <id> <front|back> <out.webp> [--labels <png>] [--preview <gif>] [--sheet <png>]

It reads `assets-src/imagegen/trio-anim/stills/<side>/<id>(<side>).png` (the 920 px source) and writes the 5x frames
on a canvas padded to the room the static placement leaves (1060 to 1070 px square), so no moving part pushes the
pages' union past the static cell; it asserts that and frame 0.

The motion: Titanox heaves (body and shoulders breathe, the fists shift on the thighs, the broken chain ends swing);
Vespera floats while its four hands orbit in their halos and its tail waves; Necrion floats, its upper rings swing
from their chains, the lower rings sway and the flame wisps and tail flicker.

**What it adds to `rig_forms.py`:**

- 8 x 8 sub-pixels per art pixel, splatted forward; an output pixel takes the majority colour of what lands on it, is
  opaque at 40 % coverage, and the front-most bone that covers a quarter of it wins.
- Pieces. A bone with `comp` owns one whole 8-connected component (Vespera's floating hands); one with `claim` owns
  every opaque pixel of its box and colour class (`gold`, `cyan`, `goldrim`, `notgold`, `notcyan`); `rigid` moves it
  as one piece. Thin chains, links and rings blended by distance sheared into noise; as rigid pieces they swing clean.
  Necrion's upper rings and their upper chain links are one piece turning about the point where the chain is cut.
- An underlayer. A part with `under=d` that slides over another (Titanox's fists on its thighs, Vespera's and
  Necrion's floating pieces over the body) carries a skin up to d px deep in the colour of the nearest part behind
  it, so nothing tears open where it moves away.
- The still's own gaps stay open when they are slits (opaque on both sides) or nearly enclosed; other hairline tears
  are filled. Pixels no bone may own take the label of the nearest owned pixel, and `nobox` cuts boxes out of a bone
  (Titanox's arms stay off the thighs).

Measured motion (silhouette change between the two most different frames): Titanox 28 % (front and back; a compact
body, so the chains and pauldrons do most of the moving), Vespera 39 / 35 %, Necrion 37 / 36 %.
