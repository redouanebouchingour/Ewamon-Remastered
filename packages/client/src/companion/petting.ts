/**
 * A hand on its head (`.design/companions.md`): what the creature and the hand do, second by second, by its temperament (`voiceOf`) and by how well it knows
 * its trainer. Pure: `scene/CompanionViews.ts` lays the numbers on the rig (render `TenderPose`, `setRest`), on the trainer's arm and the camera.
 */
import type { VoiceStyle } from '../talk/buddyFacts';

export interface PetFrame {
  /** how much it looks at its trainer; turned away on top of that (rad, + = its left), nose up (rad), head on one side (rad) */
  lookW: number; turn: number; nose: number; tilt: number;
  /** eyes shut 0..1, ears back 0..1, the tail 0..1 and how fast (Hz) */
  shut: number; ears: number; wag: number; wagHz: number;
  /** it bends into the hand (rad) and lets itself down (share of its height) */
  nod: number; crouch: number;
  /** the hand: how much it is out, and how much it strokes */
  hand: number; stroke: number;
}

type Key = readonly [t: number, v: Partial<Omit<PetFrame, 'wagHz'>>];

export interface PetScript {
  readonly ms: number;
  readonly wagHz: number;
  readonly keys: readonly Key[];
  /** a clip of its own it plays (the first the rig has), and when (s) */
  readonly clip?: { readonly at: number; readonly names: readonly string[] };
  /** when it says something (s) */
  readonly soundAt: number;
  /** eyes shut with a happy arc, or simply shut */
  readonly smile: boolean;
}

/** Everything at rest: what a script starts from and ends on. */
export const PET_REST: PetFrame = Object.freeze({ lookW: 0, turn: 0, nose: 0, tilt: 0, shut: 0, ears: 0, wag: 0, wagHz: 2, nod: 0, crouch: 0, hand: 0, stroke: 0 });

/** Each: it sees you, the hand comes, what it does under it, and how it lets go. Times in seconds. */
export const PET_SCRIPTS: Readonly<Record<VoiceStyle, PetScript>> = Object.freeze({
  // up on its toes at once, pushes against the hand, cannot keep its tail still
  bouncy: {
    ms: 4600, wagHz: 3.4, soundAt: 0.5, smile: true, clip: { at: 3.55, names: ['idle_twirl', 'idle_spin', 'celebrate'] },
    keys: [
      [0, {}], [0.3, { lookW: 1, wag: 0.6 }], [0.7, { hand: 0.4, nose: 0.12, crouch: 0.05 }], [1.1, { hand: 1, stroke: 1, nose: 0.18, crouch: 0, wag: 1 }],
      [1.5, { shut: 1, tilt: 0.24, ears: 0.6, nod: 0.06 }], [2.2, { tilt: -0.2 }], [2.9, { tilt: 0.18, shut: 1 }], [3.3, { stroke: 0, hand: 0.6, shut: 0, tilt: 0 }], [3.7, { hand: 0, nose: 0, nod: 0, ears: 0 }],
      [4.6, { lookW: 0, wag: 0 }],
    ],
  },
  // leans back from the hand, looks at the ground, then comes to it
  shy: {
    ms: 5400, wagHz: 1.6, soundAt: 3.1, smile: true,
    keys: [
      [0, {}], [0.4, { lookW: 0.9 }], [0.9, { hand: 0.45, ears: 1, nod: -0.12, crouch: 0.07 }], [1.5, { hand: 0.5, turn: 0.42, nose: -0.3, lookW: 0.6 }], [2.1, { hand: 0.62, turn: 0.1, nose: -0.1, lookW: 1, nod: -0.04, ears: 0.7 }],
      [2.7, { hand: 1, stroke: 0.7, turn: 0, nose: 0, nod: 0.08, crouch: 0.03 }], [3.2, { shut: 1, tilt: 0.16, wag: 0.4, ears: 0.4 }], [4.2, { shut: 1, tilt: 0.2, nod: 0.1 }], [4.6, { hand: 0, stroke: 0, shut: 0, tilt: 0, ears: 0 }],
      [5.4, { lookW: 0, nod: 0, crouch: 0, wag: 0 }],
    ],
  },
  // chin up: this is owed to it
  proud: {
    ms: 4600, wagHz: 1.2, soundAt: 3.6, smile: false, clip: { at: 3.5, names: ['idle_flex', 'idle_display', 'idle_roar', 'celebrate'] },
    keys: [
      [0, {}], [0.45, { lookW: 1 }], [0.9, { hand: 0.6, nose: 0.3, nod: -0.05 }], [1.3, { hand: 1, stroke: 0.8, nose: 0.34, lookW: 0.5 }], [1.7, { shut: 1, wag: 0.35 }], [2.8, { shut: 1, nose: 0.4 }],
      [3.2, { hand: 0, stroke: 0, shut: 0, nose: 0.2, lookW: 1 }], [4.6, { lookW: 0, nose: 0, nod: 0, wag: 0 }],
    ],
  },
  // sinks lower with every stroke
  sleepy: {
    ms: 5400, wagHz: 0.9, soundAt: 4.5, smile: false, clip: { at: 4.35, names: ['idle_yawn', 'idle_stretch'] },
    keys: [
      [0, {}], [0.7, { lookW: 0.9 }], [1.3, { hand: 1, stroke: 0.6, nose: 0.05 }], [1.9, { shut: 1, crouch: 0.08, wag: 0.25 }], [2.9, { crouch: 0.18, nod: 0.1, nose: -0.12, lookW: 0.4, ears: 0.3 }], [3.7, { crouch: 0.24, nod: 0.12, nose: -0.2, tilt: 0.14 }],
      [4.2, { hand: 0, stroke: 0, shut: 0 }], [5.4, { lookW: 0, crouch: 0, nod: 0, nose: 0, tilt: 0, wag: 0, ears: 0 }],
    ],
  },
  // looks the other way. Does not walk away, though
  grumpy: {
    ms: 5000, wagHz: 1.1, soundAt: 0.8, smile: false,
    keys: [
      [0, {}], [0.4, { lookW: 1 }], [0.9, { hand: 0.7, turn: -0.75, nose: 0.12, ears: 0.8 }], [1.4, { hand: 1, stroke: 0.6, turn: -0.85 }], [2.1, { turn: -0.6, ears: 0.6 }], [2.7, { turn: -0.12, nod: 0.08, wag: 0.3 }],
      [3.1, { shut: 1, tilt: -0.2, nod: 0.1, wag: 0.5 }], [3.9, { shut: 1, tilt: -0.22 }], [4.1, { shut: 0, hand: 0, stroke: 0, turn: -0.5, tilt: 0, nod: 0, wag: 0 }], [5, { lookW: 0, turn: 0, nose: 0, ears: 0 }],
    ],
  },
  // smells the hand first, from both sides
  curious: {
    ms: 5000, wagHz: 2.2, soundAt: 1.9, smile: true, clip: { at: 4, names: ['idle_look'] },
    keys: [
      [0, {}], [0.35, { lookW: 1 }], [0.7, { hand: 0.55, nod: 0.12, tilt: 0.3 }], [1.05, { nose: 0.1, tilt: 0.3 }], [1.25, { nose: -0.02, tilt: 0 }], [1.45, { nose: 0.1, tilt: -0.3 }], [1.65, { nose: -0.02 }], [1.85, { nose: 0.06, tilt: -0.28, wag: 0.4 }],
      [2.3, { hand: 1, stroke: 0.9, tilt: 0, nod: 0.06 }], [2.7, { shut: 1, wag: 0.9, ears: 0.5, tilt: 0.16 }], [3.6, { shut: 1, tilt: 0.2 }], [3.9, { hand: 0, stroke: 0, shut: 0, tilt: 0 }], [5, { lookW: 0, nod: 0, nose: 0, wag: 0, ears: 0 }],
    ],
  },
});

const CHANNELS = ['lookW', 'turn', 'nose', 'tilt', 'shut', 'ears', 'wag', 'nod', 'crouch', 'hand', 'stroke'] as const;

/** One that has only just met you gives itself less: no weight in the hand, eyes open until it knows you (stage 2). */
export function reserve(stage: number): { readonly lean: number; readonly shut: boolean; readonly wag: number } {
  return { lean: [0.45, 0.7, 1, 1, 1.15][stage] ?? 1, shut: stage >= 2, wag: [0.4, 0.7, 1, 1, 1.2][stage] ?? 1 };
}

/** What the script has at `t` seconds, into `out`. Each number holds until the key before the one that changes it, and eases from there; zero allocation. */
export function petFrame(s: PetScript, t: number, stage: number, out: PetFrame): PetFrame {
  for (const c of CHANNELS) out[c] = channel(s.keys, c, t);
  const r = reserve(stage);
  out.nod *= r.lean; out.crouch *= r.lean; out.tilt *= r.lean; out.wag = Math.min(1, out.wag * r.wag);
  if (!r.shut) out.shut = 0;
  out.wagHz = s.wagHz;
  return out;
}

function channel(keys: readonly Key[], c: (typeof CHANNELS)[number], t: number): number {
  let v0 = 0;
  for (let i = 0; i < keys.length; i++) {
    const kt = keys[i]![0]; const x = keys[i]![1][c];
    if (x === undefined) continue;
    const from = i > 0 ? keys[i - 1]![0] : 0;
    if (t <= from) return v0;
    if (t < kt) { const u = (t - from) / (kt - from); return v0 + (x - v0) * u * u * (3 - 2 * u); }
    v0 = x;
  }
  return v0;
}
