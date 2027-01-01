# Tenjin Voidraxis: Gemini prompts

Cosmic/Dragon legendary, 4 m tall. **Direction: night breaks open** (the user's pick, 2027-01-01). The dark skin splits
along its glowing cracks, a dragon of light stands inside it, and the broken pieces of night become its wings.

| Kept from Voidraxis | New |
|---|---|
| Long serpent body, two thin arms, hooked claws | The body is light: ivory and pale gold |
| The web of cracks | The cracks are mended with gold |
| Starry night skin | Broken into big plates: armour on the back, four floating wings |
| Spines, streaming mane, long whiskers | White-gold, the tips still violet |
| The coiled tail | It sweeps up behind him and closes into the whole gold Tenjin ring |

## How to run it

1. Gemini image mode, a new chat, 3:2 or 4:3.
2. Attach only `refs/voidraxis-tenjin/voidraxis-ref-sheet.png` (front left, back right). No other creature: Gemini copies
   parts of whatever else is attached.
3. Paste the prompt and re-roll until the front is right. Then fix the back with the repair lines, in the same chat.
4. Name no character or series from outside the game. Gemini can drop the request, or copy the character.

## The prompt

```
Image 1 is a sheet with the two battle sprites of Voidraxis, a legendary Cosmic and Dragon creature from our creature-collecting RPG Ewamon: its front sprite (left) and its back sprite (right). Voidraxis is older than the world: a huge serpent dragon made of night sky, with dark indigo and violet skin full of tiny stars, a web of bright cracks over its whole body, a long streaming mane, a crown of spines, long whiskers and two thin arms with hooked claws.

Redraw the sheet as TENJIN VOIDRAXIS, its heavenly form: the same dragon, but its skin of night has broken open along the cracks and a dragon made of light is standing inside it. This is a big transformation, majestic and powerful, and still clearly the same dragon.
- Body: the throat, belly, face, arms and the inside of the coils are now smooth ivory white and pale gold, like solid light. This is the largest and brightest part of the creature.
- Night armour: large angular plates of its old dark indigo skin, full of tiny white stars, still cover the top of its back, its brow and its forearms. Every plate has a clean bright gold edge, and thin gold seams run between them, like kintsugi, cracks mended with gold.
- Wings: four great wings spread behind its shoulders, two large upper wings and two smaller lower wings. Each wing is made of five or six big sharp shards of the same starry night skin with gold edges, fitted closely together like a broken mirror. No feathers and no bat skin. The wings float just behind the body.
- Ring: the end of its tail sweeps up behind its back and closes into one large whole thin gold ring behind its head, unbroken, with twelve small gold ticks around it and a small round lens at the top.
- Head: the same long dragon snout, spines, mane and whiskers as in image 1. The spines are gold, the mane is white-gold with violet tips, and the whiskers are gold. Mouth closed, calm and certain.
- Eyes: calm, softly white-gold.
- Pose: it no longer crouches over its coils. It rises tall out of one wide coil with its chest open, one clawed hand held out in front of it, palm up.

Colours: ivory #fff6df, pale gold #ffe08a, deep gold #d99a2b, night indigo #1a1450, violet #5a2fa8, star white #ffffff, outline #0d0920.

Keep the sheet layout of image 1: the FRONT sprite on the left half (3/4 view facing slightly left) and the BACK sprite on the right half (3/4 rear view, facing away toward the upper right: we see its back, not its face). Both the same size, both bottom-aligned, with clear empty space between them. Use the empty space above for the taller pose, the ring and the wings. Nothing may be cut off. Front and back must show the same form with the same colours, the same four wings and the same ring.

Style: match image 1 exactly: the same pixel-art technique, the same pixel size, the same dark outline weight, flat cel shading with hard edges and the same level of detail. No gradients, no blur, no anti-aliasing. Do not draw any aura, glow, light rays, sparks or flames around the creature (the game draws those), and no small loose pieces floating away from it.

Background: one perfectly flat solid pure green #00FF00 everywhere around both sprites and inside every opening, no gradient, no ground shadow, no glow on the background. Do not use green or teal anywhere on the creature. No text, no labels, no frame, exactly two sprites.
```

## Run log

**Sheet 1 (2027-01-01), saved as `voidraxis_tenjin-sheet.png`, 1248 x 831.** The design holds: shard wings, whole ring, still
Voidraxis. Kept from it: the crouch over the coils and the open mouth. To repair, in the same chat, front first:

```
Keep this sheet exactly as it is: same design, pose, size, wings and ring. Change only the FRONT sprite on the left:
- The body is too beige. Make it look like solid light: almost pure white on the throat, belly and face, pale gold only in the shadows, no tan or brown inside the body.
- The thin brown cracks on the body become clean bright gold seams.
- The eye is lost. Make it clearly visible: bright white-gold, with a dark indigo edge around it.
- Three or four more large plates of dark starry night skin with gold edges lie along the top of the coils.
- Remove the grey speckled patches on the body.
Same pixel size, same dark outline, same flat green #00FF00 background, no glow.
```

**Sheet 2 (2027-01-01), saved as `voidraxis_tenjin-sheet2.png`, 1248 x 831.** The front is good: night along the whole back and
the coils, light on the belly, the eye is there, the grey patches are gone. Gemini also closed its mouth, which suits the
calm form. By hand at the import: a little gold in the white eye. The back did not change yet:

```
The FRONT sprite on the left is finished. Keep it exactly as it is. The BACK sprite on the right is still the old version: redraw it completely, so it is the finished dragon of the left sprite seen from behind, in the same place, size and pose as now.
- Use the same skin as the left sprite. Dark indigo starry night skin with gold seams covers its whole back: a broad band from under the mane down the full length of the neck and body, and over the top and outer side of every coil. We are looking at its back, so most of the body we see is night skin. Ivory and pale gold show only along the edges, where the belly begins, and at the tip of the tail.
- The row of gold spines runs along the middle of the night skin.
- Its forearm has the same dark starry plate as on the left, and the claws are ivory.
- The wings and the ring float behind its back, so from this side they are closest to us: draw the inner ends of the wings and the lower part of the ring in front of the mane and the neck, not hidden behind them.
- We see the back of its head and mane. No eye, no face.
Same pixel size, same dark outline, same colours as the left sprite, same flat green #00FF00 background, no glow.
```

**If Gemini hands back the same sheet** (it did): a new chat, 1:1, only the back. Attach `tenjin_front.png`, then
`voidraxis_back.png`, both in `refs/voidraxis-tenjin/`.

```
Image 1 is Tenjin Voidraxis, a serpent dragon from our creature-collecting RPG Ewamon, seen from the front. Image 2 is the back sprite of its older form: use image 2 only for the pose, the camera angle and the framing, not for the colours or the design.

Draw one new sprite: the dragon of image 1 seen from behind, in the pose and the rear 3/4 angle of image 2, facing away toward the upper right. We see its back and the back of its mane, not its eye or its face.
- Skin: dark indigo starry night skin with gold seams covers its whole back: a broad band from under the mane down the full length of the neck and body, and over the top and outer side of every coil. Most of the body we see is night skin. Ivory and pale gold show only along the edges, where the belly begins, and at the tip of the tail.
- A row of gold spines runs along the middle of the night skin.
- Mane white-gold with violet tips, gold horns and spines, pale gold whiskers, ivory hands and claws, and a dark starry plate on the forearm.
- Behind its back float the same four wings of starry shards with gold edges and the same whole gold ring with its ticks and round lens. We look from behind, so they are closest to us: the inner ends of the wings and the lower part of the ring are drawn in front of the mane and the neck.

Style: the same pixel art, pixel size, dark outline, colours and flat cel shading as image 1. Hard edges, no gradients, no blur, no aura, glow, rays or sparks.
Full body, centered, nothing cut off. Background: one perfectly flat solid green #00FF00 everywhere, also inside every opening, no shadow. No green or teal on the creature. No text, no frame, exactly one creature. Square 1:1.
```

**Finals (2027-01-01), run in the user's Gemini.** `voidraxis_tenjin-front-final.jpeg` (chat "Serpent Dragon Sprite") and
`voidraxis_tenjin-back-final.jpeg` (chat "Voidraxis Sprite Generation", fourth picture), 1024 x 1024 each, in
`assets-src/imagegen/mythic-forms/`. The cut sprites are in its `out/`: front 282 x 303 art pixels (3.07 px each), back
282 x 294 (3.40 px each), so both show at one scale. Learned: one sprite per chat with only that sprite attached. Asked for
a front in the chat of the back, Gemini mixed the two sets of coils.

## Repairs

Paste one of these in the same chat when a result is nearly right.

- **Still too dark, or too careful:** `Push the transformation much further. At least two thirds of the body is ivory and gold light. The dark starry skin is only left on the back plates, the brow, the forearms and the wings. Change nothing else.`
- **Normal wings:** `Redraw only the wings. Each wing is five or six large flat angular shards of starry night skin with gold edges, fitted together like a broken mirror. No feathers, no membrane, no wing bones.`
- **The tail ring is a mess:** `Keep everything, but let the tail end in the coil on the ground. Put one separate whole thin gold ring behind its head, with twelve small ticks and a small round lens at the top.`
- **No longer Voidraxis:** `Keep the colours and the wings, but bring back the head of image 1 exactly: the same long snout, the same spines, the same streaming mane and the same whiskers.`
- **The back shows its face or its side:** `Keep the left sprite unchanged. Redraw only the right sprite: the same dragon seen from behind, facing away toward the upper right. We see its back and the back of its mane, not its face.`
- **Too smooth:** `Redraw the same sheet as true pixel art with the pixel size and dark outline of image 1: big square pixels, hard edges, 3 or 4 flat tones per colour, no gradients.`
- **Glow or a dirty background:** `Same two sprites, unchanged. Remove every glow, ray, spark and shadow, and make the whole background one flat solid green #00FF00.`

## Accept a sheet when

- it is Voidraxis at first glance, and he is mostly light;
- there are four shard wings and one whole gold ring, the same in front and back;
- the head, both arms, the wings and the coil are complete and nothing is cut off;
- the pixels are square, and the green is flat with no glow or shadow;
- it does not look like a known character. If it does, re-roll.

Save the sheet as `assets-src/imagegen/mythic-forms/voidraxis_tenjin-sheet.png`. That folder's `process.py` cuts a sheet
like this into the two sprites. It splits by the middle of the sheet, so no wing may cross or touch the other sprite.
