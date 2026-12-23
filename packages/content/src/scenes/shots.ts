/**
 * The camera's vocabulary (SPEC §3.23): the angles every conversation is cut from. The speaker stands on the anchor, facing
 * forward; `D` metres before them the player faces back. `side` 1 films from the right hand of whoever stands on the anchor,
 * -1 from the left: a scene stays on one side of the line between the two, or its cuts read as a jump.
 */
import type { CastMember, ShotCam } from './types';

/** How far the player stands from whoever speaks. */
export const TALK_M = 2.1;

export const you = (forward = TALK_M, right = 0): CastMember => ({ kind: 'player', id: 'you', at: [right, 0, forward], yaw: Math.PI });
export const npc = (id: string, name: string, npcId: string): CastMember => ({ kind: 'person', id, name, npc: npcId, at: [0, 0, 0], yaw: 0 });

type Side = 1 | -1;

/** Both of them from the side, drifting closer. */
export const twoShot = (side: Side = 1, D = TALK_M): ShotCam => ({
  from: { pos: [side * 3.9, 1.35, D * 0.62], look: [0, 1.12, D * 0.48], fov: 34 },
  to: { pos: [side * 3.5, 1.4, D * 0.7], look: [0, 1.15, D * 0.46], fov: 34 },
  ease: 'linear',
});

/** The speaker over the player's shoulder: the player's hair holds the near edge, the speaker stands a little to the far side of the middle. */
export const overYou = (who: string, side: Side = 1, D = TALK_M): ShotCam => ({
  from: { pos: [side * 1.25, 1.52, D + 1.32], look: { on: who, at: 'head', off: [side * -0.1, -0.08, 0] }, fov: 29 },
  to: { pos: [side * 1.17, 1.5, D + 1.2], look: { on: who, at: 'head', off: [side * -0.08, -0.08, 0] }, fov: 29 },
  ease: 'linear',
});

/** The player over the speaker's shoulder: what the words do. */
export const overThem = (side: Side = 1, D = TALK_M): ShotCam => ({
  from: { pos: [side * 1.22, 1.52, -1.3], look: { on: 'you', at: 'head', off: [side * -0.1, -0.08, 0] }, fov: 29 },
  to: { pos: [side * 1.14, 1.5, -1.15 - D * 0.02], look: { on: 'you', at: 'head', off: [side * -0.08, -0.08, 0] }, fov: 29 },
  ease: 'linear',
});

/** A face, with air over the hair and the chin clear of a subtitle of three lines. `push`: how far the lens creeps in while it speaks (m). */
export const face = (who: string, side: Side = 1, push = 0.18): ShotCam => ({
  from: { pos: { on: who, at: 'head', off: [side * 0.5, 0.05, 1.75] }, look: { on: who, at: 'head', off: [0, -0.035, 0] }, fov: 30 },
  to: { pos: { on: who, at: 'head', off: [side * 0.45, 0.05, 1.75 - push] }, look: { on: who, at: 'head', off: [0, -0.035, 0] }, fov: 29.5 },
  ease: 'linear',
});

/** Head to hands: a face that also gives, shows or holds something. The hands stay over the subtitle. */
export const medium = (who: string, side: Side = 1, push = 0.15): ShotCam => ({
  from: { pos: { on: who, at: 'head', off: [side * 0.62, -0.02, 2.2] }, look: { on: who, at: 'head', off: [side * -0.05, -0.24, 0] }, fov: 35 },
  to: { pos: { on: who, at: 'head', off: [side * 0.55, -0.02, 2.2 - push] }, look: { on: who, at: 'head', off: [side * -0.05, -0.24, 0] }, fov: 35 },
  ease: 'linear',
});

/** The place with the two of them small in it: how a scene opens, or lets go. */
export const wide = (side: Side = 1, D = TALK_M): ShotCam => ({
  from: { pos: [side * 5.2, 1.7, D + 4.4], look: [0, 1.25, D * 0.3], fov: 40 },
  to: { pos: [side * 4.5, 1.65, D + 3.6], look: [0, 1.25, D * 0.35], fov: 40 },
  ease: 'inOut',
});

/** Up and back, for the last words. */
export const letGo = (side: Side = 1, D = TALK_M): ShotCam => ({
  from: { pos: [side * 1.9, 1.6, D + 2.4], look: [0, 1.15, D * 0.45], fov: 34 },
  to: { pos: [side * 2.6, 2.5, D + 4.2], look: [0, 1.05, D * 0.5], fov: 34 },
  ease: 'in',
});
