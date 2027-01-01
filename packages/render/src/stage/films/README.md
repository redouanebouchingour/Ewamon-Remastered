# Making a film

A film is what plays the first time a battler uses its signature move in a battle: five seconds of cinema with camera shots of its
own. Every later use is the move's effect in front of the battle camera (`../signatures/`), which a film never touches.
The bar is `getsuga.ts` with `getsugaKit.ts`. The user's words for it: "pure cinema", "looks the best".

## The clock (`FILM` in `film.ts`; the client and the sounds hold the same)

0 the cut-in band covers the middle of the picture, the world of the film comes up behind it · 1100 the charge, the body's
`signature` clip and the sound begin · 2700 the release · **3200 the impact** (the damage frame, frozen for a moment by hitstop) ·
4300 to 4900 the lens goes home · 5000 over. Several hits land 220 ms apart from 3200.

## What a film is made of

1. **One idea nobody else has.** A world of its own (Getsuga: a black night with one enormous moon) and one thing that happens to it
   (the moon is cut in two). Not a recoloured Getsuga: no moon, no ink cut, no black fire in any other film.
2. **Eight to ten shots**, each with a reason, hard cuts between them: a face so close that an eye fills the frame; a low shot that makes
   the creature huge; the power gathering; a beat of stillness right before the release (2550 to 2700, it is what makes the blow land);
   the release from behind or along the weapon; a shot that travels with the attack; the impact; the wide aftermath with the user in
   the foreground; home.
3. **The body acts.** Give the creature a `signature` clip of 3.6 s in `tools/creature-models/rigs/<id>.mjs` (and in the rigs of its forms, if they do
   not share it): anticipation, gather, a held breath, an explosive release at 1.60 to 1.62 s, follow-through to 2.6, back to the idle rest
   pose by 3.6. `rigs/bankaiser.mjs` `getsuga` is the example. Loose parts (hair, cloth, tail, chains) follow through. Not one stiff frame.
4. **Pieces**: meshes moved by uniforms in the vertex or fragment stage (`../cinemaKit.ts` `piece`, `overlay`, `Flares`; `getsugaKit.ts` for
   how to write one). Few materials: at most nine per film. Geometry and materials are built in the constructor and disposed in `dispose`.
5. **Light**: `grade(dark, exposure)` each frame. With `dark` 1 the zone's own shadow tint is gone, so black is black. Bright films (sun, dawn)
   are welcome: they still take the arena out of the picture with a sky of their own.

## Rules (`packages/render/test/films.test.ts` checks most of them)

- A frame allocates nothing: scratch vectors at module level. No light, no material, no geometry is made after the constructor.
- `shoot` writes `rig.cine` (`pos`, `look`, `fov`, `roll`) every frame. The base eases it in and out, and keeps it inside the sky and above the ground.
- Every length is a share of `this.h` (the user, 1.2 to 3.5 m), `this.dh` (the foe, 0.6 to 3.5 m) or `this.dist`: a giant and a pebble both work, from either side.
- Keep the lens on `this.s`'s side unless a shot of one face alone needs the other: left stays left from cut to cut.
- `hit(ms)` for beats: particles (`burst`), shakes (`d.rig.shake`). What moves by time uses `t`, so the hitstop freezes it.
- A film that flashes white does so at most twice, half a second apart (three flashes a second are a danger to some players).
- The base clears lamps, fences, trees, the ring's stone edge, and everybody who is not in the fight (townsfolk, wild creatures, a battle next door) out of your sky: lay a floor of your own over the ring (its top is at the battlers' feet).
- `overlay()` blurs what stands behind it through the lens' mask and a flare shows its card over a sharp sky: `crisp()` (`skinKit.ts`) and `crispFlares()` (`miracleKit.ts`) do not.
- Shared by films: `lensKit.ts` (sky, ground, lens card), `skinKit.ts` (a reflection, a dark double of a body), `rigs/lib/signature.mjs` (clip helpers).
- Name every mesh `ewa:cinema:<fx>-…`; `piece('<fx>-…')` does it. Everything it shows is hidden again in `hideAll`.
- Hidden means `visible = false` or `alphaOf(m, 0)`; the root alone does not count for the tests.
- Colours: no blue in a crimson (bloom makes it pink); additive light over a bright sky disappears, dark shapes need ordinary blending.
- A comment at the top with the shots and their ms, like `getsuga.ts`.
