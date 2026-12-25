/**
 * The ground of a wild battle (SPEC §10.7.5 "A wild battle has no ring", IMPLEMENTATION-NOTES "The wild stage"): the two
 * fight in the grass where they met. Nothing is built and nothing is levelled; what grows there makes room.
 *
 * - grass: trodden down round each fighter's feet and rising again over a couple of metres, so the feet show from the low
 *   battle camera and the clearing reads as trodden, not mown; knee high on the lens' side; gone at the lens' own feet, where the
 *   battle panel lies over it and every blade would still be drawn as large as it gets; everywhere else as it was;
 * - bushes, rocks and trees: gone as a whole, and only where the two stand and between the lens and them. What stands
 *   behind the foe is the picture.
 *
 * Written through the zone's `ScatterMask` like the ring's own clearing (`battleStage.ts`): no mesh, no material, no program.
 */
import type { GroundCoverMask } from './battleStage.js';

export const WILD = Object.freeze({
  /** Round a fighter: trodden to `trodden` of its height out to its body's radius + `feetM` (m), and back by `easeM` more. */
  feetM: 0.45, easeM: 2.4, trodden: 0.12, bodyMaxM: 2,
  /** Before the lens the grass keeps this share of its height: it frames the bottom of the picture and hides nobody. */
  lensGrass: 0.3,
  /** ... and is not drawn at the lens' own feet, this share of its way out (m at most), back by `underEaseM`: the battle panel lies there. */
  underShare: 0.62, underMaxM: 4.2, underEaseM: 0.8,
  /** What stands taller is gone this far (m) past the fighters' own reach round the centre, within these; and this far past the lens' way. */
  roomM: 0.7, roomMinM: 3, roomMaxM: 4.4, lensMarginM: 2.4,
  /** Merged static props (a fence, a post) inside this of the centre. */
  propM: 3.6,
  /** Another player's wild battle: bushes, rocks and trees inside this of its centre; the grass there low, for a passer-by sees over it, not into it. */
  watchedM: 3, watchedGrass: 0.25, watchedEaseM: 1.6,
  /** At night the two are lit a little, from the beacons' places and in the moon's colour (share of a ring beacon's strength). */
  nightFill: 0.22, moon: [0.66, 0.8, 1] as const,
});

/** `COVER` bits (zone/scatter.ts). */
const GROUND = 1; const TALL = 2 | 4 | 8;

/** Mask slots a wild battle writes. */
export interface WildSlots { readonly near: number; readonly foe: number; readonly room: number; readonly lens: number; readonly lensTall: number; readonly under: number }

/** A fighter's place (world) and its body's radius (m); `r` 0 = nobody there yet. */
export interface Trodden { x: number; z: number; r: number }

/** How far round the centre what stands taller must go: past the fighter farthest out (m from the centre, body included). */
export function wildRoom(reach: number): number { return Math.min(WILD.roomMaxM, Math.max(WILD.roomMinM, reach + WILD.roomM)); }

/** Writes the clearing, `k` of the way (0 = as it grew … 1 = done). `reach` = `wildRoom`'s; `lens`: the disc of its way (the stage's); `eye`: where it stands, `r` its way out (m). */
export function treadGround(
  m: GroundCoverMask, s: WildSlots, k: number, cx: number, cz: number, reach: number, near: Readonly<Trodden>, foe: Readonly<Trodden>, lens: Readonly<Trodden>, eye: Readonly<Trodden>,
): void {
  if (k <= 0) { leaveGround(m, s); return; }
  const down = (floor: number): number => 1 - k * (1 - floor);
  for (const [slot, f] of [[s.near, near], [s.foe, foe]] as const) {
    if (f.r <= 0) { m.clear(slot); continue; }
    const r = Math.min(WILD.bodyMaxM, f.r) + WILD.feetM;
    m.set(slot, f.x, f.z, r, r + WILD.easeM, down(WILD.trodden), GROUND);
  }
  const room = wildRoom(reach);
  m.set(s.room, cx, cz, room, room + 0.05, 1 - k, TALL);
  m.set(s.lens, lens.x, lens.z, lens.r, lens.r + WILD.easeM, down(WILD.lensGrass), GROUND);
  const under = Math.min(WILD.underMaxM, eye.r * WILD.underShare);
  m.set(s.under, eye.x, eye.z, under, under + WILD.underEaseM, 1 - k, GROUND);
  m.set(s.lensTall, lens.x, lens.z, lens.r, lens.r + 0.05, 1 - k, TALL);
}

export function leaveGround(m: GroundCoverMask, s: WildSlots): void {
  m.clear(s.near); m.clear(s.foe); m.clear(s.room); m.clear(s.lens); m.clear(s.lensTall); m.clear(s.under);
}
